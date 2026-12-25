# Architecture

The local deployment consists of a read-only FastAPI service serving a Vite production build and a separate Python batch job. FastAPI validates scenario inputs with Pydantic. Bound query values constrain dashboard filters. Stored snapshots keep prediction responses independent of the current system clock.

```mermaid
flowchart LR
  UCI[UCI workbook] --> ETL[Python and Parquet]
  ETL --> D[(DuckDB)]
  D --> M[dbt transformations and tests]
  D --> ML[Model training and evaluation]
  ML --> D
  ML --> J[JSON evaluation summaries]
  D --> A[FastAPI]
  J --> A
  A --> UI[React and Recharts]
  D --> P[Power BI Parquet exports]
```

```mermaid
flowchart TD
  A[Two source sheets] --> B[Validate and fingerprint]
  B --> C[Canonical rows and overlap checks]
  C --> D[Audit all dispositions]
  D --> E[Sales and credits]
  D --> F[Quarantined lines]
  E --> G[Reconcile daily totals]
  G --> H[Feature snapshots and marts]
  H --> I[SQL checks and exports]
```

```mermaid
erDiagram
  DIM_DATE ||--o{ FACT_ORDER_LINES : dated
  DIM_PRODUCTS ||--o{ FACT_ORDER_LINES : identifies
  DIM_GEOGRAPHY ||--o{ FACT_ORDER_LINES : located
  DIM_CUSTOMERS o|--o{ FACT_ORDER_LINES : purchased
  DIM_CUSTOMERS ||--o| CUSTOMER_FEATURES : observed
  CUSTOMER_FEATURES ||--|| CUSTOMER_SEGMENTS : grouped
  CUSTOMER_FEATURES ||--|| CUSTOMER_PREDICTIONS : scored
```

The forecast uses future dates beyond the historical calendar. Cohort and rule tables have their own grains. Use separate visual axes in Power BI. dbt builds QA marts from the same fact table and can run independently after ETL. The application reads DuckDB directly. Production hardening would add authenticated access, monitored scheduled releases, versioned model registries and atomic swaps after all tests pass.

DuckDB writes the Parquet cache on Windows. Other platforms use PyArrow. DuckDB checks exported row counts across all supported platforms.
