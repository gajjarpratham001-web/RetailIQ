select customer_id,min(day_key) filter(where gross>0) as acquired,
sum(net) as net,count(*) filter(where gross>0) as orders
from {{ ref('int_invoices') }} where customer_id is not null group by 1
