-- Two-level Apriori. Both members must independently meet minimum support.
create or replace temp table baskets as
select distinct invoice,sku,day_key>=date '2011-09-01' as holdout
from fact_order_lines where not credit and day_key<date '2011-12-01';
create or replace temp table items as
with totals as (select count(distinct invoice) filter(not holdout) n from baskets)
select sku,count(*) filter(not holdout) hits,count(*) filter(holdout) trials,n
from baskets cross join totals group by sku,n having hits>=0.003*n;
create or replace temp table frequent as select invoice,sku,holdout from baskets join items using(sku);
create or replace table rules as
with pairs as (
select a.sku,b.sku complement,count(*) filter(not a.holdout) together,count(*) filter(a.holdout) successes
from frequent a join frequent b on a.invoice=b.invoice and a.sku<>b.sku group by 1,2)
select p.sku,p.complement,a.hits,together,together/a.n support,
 together/a.hits confidence,confidence/(b.hits/b.n) lift,
 support-a.hits*b.hits/(a.n*b.n) leverage,
 a.trials,successes,successes/nullif(a.trials,0) test_confidence
from pairs p join items a on p.sku=a.sku join items b on p.complement=b.sku
where together>=0.003*a.n and together/a.hits>=0.15 and together*a.n>1.5*a.hits*b.hits;
create or replace view recommendations as
select r.*,p.product,q.product suggestion from rules r join dim_products p using(sku)
join dim_products q on q.sku=r.complement;

create or replace table lifecycle as
with ranked as (
select customer_id,day_key,gross,country,row_number() over(partition by customer_id order by day_key,invoice) seq,
min(day_key) over(partition by customer_id) acquired
from orders where customer_id is not null and day_key<'2011-12-01')
select customer_id,acquired,date_trunc('month',acquired)::date cohort,
min(day_key) filter(seq=2)-acquired second_days,
count(*) filter(day_key-acquired<30) first_orders,
bool_or(day_key-acquired between 30 and 89) retained,avg(gross) aov,count(*) frequency,
first(country order by seq) market
from ranked group by customer_id,acquired;

create or replace table cohorts as
with active as (
select cohort,date_diff('month',cohort,day_key) age_months,
count(distinct customer_id) buyers,sum(gross) sales
from lifecycle join orders using(customer_id) where day_key<'2011-12-01' group by all),
base as (select cohort,buyers initial,sales initial_sales from active where age_months=0)
select cohort,age_months,initial,coalesce(buyers,0) buyers,coalesce(sales,0) sales,
 coalesce(buyers,0)/initial retention,coalesce(sales,0)/initial_sales revenue_retention
from (select * from base cross join range(24) t(age_months)
where cohort+age_months*interval 1 month < date '2011-12-01')
left join active using(cohort,age_months);
