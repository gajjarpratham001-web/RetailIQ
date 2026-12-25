"""Full offline rebuild after initial download."""

import logging
from pathlib import Path
from pipelines import warehouse, behaviour, deliver
from models import customers, demand


def main() -> None:
    logging.basicConfig(
        level=logging.INFO, format='{"time":"%(asctime)s","stage":"%(message)s"}'
    )
    Path("data/processed").mkdir(parents=True, exist_ok=True)
    for step in [
        warehouse.build,
        customers.run,
        demand.run,
        behaviour.run,
        deliver.run,
    ]:
        logging.getLogger(__name__).info(step.__module__)
        step()
    logging.getLogger(__name__).info("complete")


if __name__ == "__main__":
    main()
