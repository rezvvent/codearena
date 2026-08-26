import asyncio
import signal
import logging
from src.worker import JudgeWorker

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("codearena.judge")


async def main():
    worker = JudgeWorker()

    loop = asyncio.get_running_loop()
    stop_event = asyncio.Event()

    def handle_signal():
        logger.info("Received termination signal, shutting down...")
        asyncio.create_task(worker.stop())
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, handle_signal)
        except NotImplementedError:
            # Signal handlers not implemented on Windows
            pass

    worker_task = asyncio.create_task(worker.start())

    await stop_event.wait()
    await worker.stop()
    try:
        await worker_task
    except asyncio.CancelledError:
        pass


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, SystemExit):
        logger.info("Judge Worker stopped.")
