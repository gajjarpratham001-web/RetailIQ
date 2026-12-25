-- 01 Monthly growth
with m as (select *,lag(revenue) over(order by month_start) prev_net from monthly)
select *, revenue/nullif(prev_net,0)-1 growth from m order by 1;
-- 02 Comparable annual growth
select a.month_start,a.revenue/b.revenue-1 growth from monthly a join monthly b on a.month_start=b.month_start+interval '1 year';
-- 03 Running net
select month_start,sum(revenue) over(partition by year(month_start) order by month_start) ytd from monthly;
-- 04 Four-week trailing average
select day_key,avg(revenue) over(order by day_key rows between 27 preceding and current row) daily_mean from daily;
-- 05 Annual market leaders
with markets as (select year(day_key) yr,country,sum(amount) net from fact_order_lines where day_key<'2011-12-01' group by all)
select *,rank() over(partition by yr order by net desc) as ranking from markets;
-- 06 Five leading products per country
with sales as (select country,sku,sum(amount) net from fact_order_lines group by all)
select country,product,net,dense_rank() over(partition by country order by net desc) as ranking from sales join dim_products using(sku) qualify ranking<=5;
-- 07 First observed purchase
select * from orders where customer_id is not null qualify row_number() over(partition by customer_id order by day_key,invoice)=1;
-- 08 Inter-order gaps
select customer_id,invoice,lead(day_key) over(partition by customer_id order by day_key,invoice)-day_key days_to_next from orders where customer_id is not null;
-- 09 Pareto concentration
with lifetime as (select customer_id,sum(gross) sales from orders where customer_id is not null group by 1)
select *,sum(sales) over(order by sales desc,customer_id)/sum(sales) over() cum_share from lifetime;
-- 10 SKU credit exposure
select sku,sum(-amount) credits,count(distinct invoice) credit_notes from fact_cancellations group by 1 order by 2 desc;
-- 11 Basket extremes
select country,median(gross) typical,quantile_cont(gross,.99) p99 from orders group by 1;
-- 12 Observed lifetime net
select customer_id,sum(amount) net,min(first_purchase) acquired from fact_order_lines join dim_customers using(customer_id) group by 1;
-- 13 Mature repeat rates
select cohort,avg(coalesce(second_days<=90,false)::int) filter(acquired<='2011-09-01') repeat_90 from lifecycle group by 1;
-- 14 Retention at six months
select cohort,initial,buyers,retention,revenue_retention from cohorts where age_months=6;
-- 15 Market share by weekday
with totals as (select weekday,country,sum(amount) net from fact_order_lines join dim_date using(day_key) where complete_month group by all)
select *,net/sum(net) over(partition by weekday) market_share from totals;
-- 16 Anonymous contribution
select month_start,sum(amount) filter(customer_id is null)/sum(amount) anonymous_share from fact_order_lines join dim_date using(day_key) where complete_month group by 1;
-- 17 Customers above market AOV
with buyer as (select country,customer_id,avg(gross) aov from orders where customer_id is not null group by all)
select * from buyer b where aov>(select avg(gross) from orders o where o.country=b.country);
-- 18 Credited vs sold units
select sku,-sum(qty) filter(credit)/sum(qty) filter(not credit) unit_ratio from fact_order_lines group by 1 having sum(qty) filter(not credit)>=500;
-- 19 Lost accounts
select * from profiles where segment='Lost' order by monetary desc limit 100;
-- 20 Segment contribution
select segment,country,sum(amount) net from fact_order_lines join customer_segments using(customer_id) where day_key<'2011-12-01' group by all;
-- 21 Priority customers
select * from profiles where risk>=.6 and predicted_gbp>=(select quantile_cont(predicted_gbp,.9) from profiles) order by predicted_gbp desc;
-- 22 Cluster agreement
select segment,cluster,count(*) customers,median(recency) recency_days from profiles group by all;
-- 23 Highest-confidence cross-sell
select * from recommendations qualify row_number() over(partition by sku order by confidence desc,complement)=1;
-- 24 Rule robustness
select count(*) rules_tested,avg(test_confidence-confidence) mean_change from rules where trials>=50;
-- 25 Monthly volume and basket bridge
with m as (select *,gross/orders aov,lag(orders) over(order by month_start) prev_orders,lag(gross/orders) over(order by month_start) prev_aov from monthly)
select month_start,(orders-prev_orders)*prev_aov volume_effect,(aov-prev_aov)*orders basket_effect from m;
-- 26 Forecast totals
select sum(estimate) expected_30 from revenue_forecasts where day_key<date '2011-12-31';
-- 27 Product breadth
select segment,avg(diversity) products,median(gap_days) filter(frequency>1) typical_gap from profiles group by 1;
-- 28 Holiday trading
select year(day_key) yr,month(day_key) mo,avg(revenue) mean_daily_net from daily where month(day_key) in (10,11,12) and day_key<'2011-12-01' group by all;
