-- Retain original row identity. Match the multiplicity of equal lines between sheets.
create or replace table audit_lines as
with canonical as (
 select sheet,row_no,trim(invoice) invoice,upper(trim(stockcode)) sku,
 nullif(trim(description),'') product,try_cast(invoicedate as timestamp) ordered_at,
 try_cast("Customer ID" as integer) customer_id,trim(country) country,
 quantity::integer qty, price::decimal(16,4) unit_price,
 round(quantity*unit_price,2)::decimal(18,2) amount from raw_data
), numbered as (
 select *,row_number() over(partition by sheet,invoice,sku,product,ordered_at,customer_id,country,qty,unit_price order by row_no) occurrence
 from canonical
), checked as (
 select *,row_number() over(partition by invoice,sku,product,ordered_at,customer_id,country,qty,unit_price,occurrence order by sheet) copy_no
 from numbered
)
select *, case when copy_no>1 then 'Sheet overlap'
 when ordered_at is null or invoice is null or sku is null or amount is null then 'Invalid field'
 when unit_price<=0 or qty=0 then 'Nonpositive price or zero quantity'
 when not regexp_matches(sku,'^[0-9]{5}') then 'Other codes'
 when starts_with(invoice,'C') and qty>0 then 'Conflicting signs'
 when qty<0 then 'Credit' else 'Sale' end disposition
from checked;

create or replace table quality as
select disposition,count(*) as line_count,sum(amount) as signed_gbp,
 count(*) filter(customer_id is null) anonymous_lines,count(*) filter(occurrence>1) possible_repeats,
 count(*) filter(product is null) missing_names,count(*) filter(abs(amount)>=5000) large_lines
from audit_lines group by 1 order by 2 desc;

create or replace table fact_order_lines as
 select sheet,row_no,invoice,ordered_at,ordered_at::date day_key,sku,customer_id,country,qty,unit_price,
 amount,disposition='Credit' credit,occurrence>1 possible_repeat
 from audit_lines where disposition in ('Sale','Credit') order by ordered_at,sheet,row_no;
create or replace view fact_cancellations as select * from fact_order_lines where credit;
create or replace table dim_products as
 select sku,coalesce(first(product order by ordered_at desc,sheet,row_no) filter(product is not null),sku) product
 from audit_lines where disposition in ('Sale','Credit') group by 1;
create or replace table dim_customers as
 select customer_id,min(day_key) filter(not credit) first_purchase,max(day_key) filter(not credit) last_purchase
 from fact_order_lines where customer_id is not null group by 1;
create or replace table dim_geography as select distinct country from fact_order_lines;
create or replace table dim_date as
 select d::date day_key,date_trunc('month',d)::date month_start,dayname(d) weekday,
 d<date '2011-12-01' complete_month
 from range(date '2009-12-01',date '2011-12-10', interval 1 day) t(d);
create index idx_customer on fact_order_lines(customer_id);
create index idx_sku on fact_order_lines(sku);
create or replace table orders as
 select invoice,customer_id,day_key,country,sum(amount) gross,count(distinct sku) variety
 from fact_order_lines where not credit group by all;
create or replace table daily as
 select day_key,coalesce(sum(amount),0) revenue,count(distinct invoice) filter(not credit) orders,
 coalesce(sum(amount) filter(not credit),0) gross,coalesce(-sum(amount) filter(credit),0) credits
 from dim_date left join fact_order_lines using(day_key) group by 1 order by 1;
create or replace view monthly as
 select date_trunc('month',day_key)::date month_start,sum(revenue) revenue,sum(orders) orders,sum(gross) gross,sum(credits) credits
 from daily where day_key<date '2011-12-01' group by 1;
