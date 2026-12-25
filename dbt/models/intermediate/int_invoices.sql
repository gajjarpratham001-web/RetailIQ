select day_key,country,invoice,customer_id,
sum(sales) gross,sum(refunds) credits,sum(amount) net
from {{ ref('stg_lines') }} group by all
