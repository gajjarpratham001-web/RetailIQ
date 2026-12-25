select invoice, day_key, customer_id, country, sku, amount,
case when credit then 0 else amount end as sales,
case when credit then -amount else 0 end as refunds
from {{ source('warehouse','fact_order_lines') }}
