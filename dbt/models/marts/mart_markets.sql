select date_trunc('month',day_key) as month_start,country,
sum(net) revenue,sum(gross) gross,sum(credits) credits,
count(*) filter(where gross>0) as orders,count(distinct customer_id) filter(where gross>0) as buyers
from {{ ref('int_invoices') }} group by all
