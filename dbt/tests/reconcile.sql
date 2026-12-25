select 1 where
(select sum(revenue) from {{ ref('mart_markets') }}) !=
(select sum(amount) from {{ source('warehouse','fact_order_lines') }})
or exists (select 1 from {{ ref('mart_markets') }} where gross - credits <> revenue)
