"""Shared run settings. Execute commands from repository root."""
import os
from pathlib import Path
import duckdb

DB = Path(os.environ.get("RETAIL_DB","data/retail.duckdb"))
AS_OF = '2011-12-01'
SEED = 41

def connect(read_only: bool = False) -> duckdb.DuckDBPyConnection:
    return duckdb.connect(str(DB), read_only=read_only,
                          config={'threads':2,'memory_limit':'3GB'})
