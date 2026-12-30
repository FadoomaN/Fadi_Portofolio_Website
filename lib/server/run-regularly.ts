/** Runs a task now and then again and again, for as long as the application runs. A failure is logged, and the next run comes as usual. */
export function runRegularly(name: string, every: number, task: () => Promise<unknown>) {
  let isRunning = false;
  const run = async () => {
    // Two runs at the same time would do the same work twice.
    if (isRunning) return;
    isRunning = true;
    try {
      await task();
    } catch (reason) {
      console.error(`${name} failed`, reason);
    } finally {
      isRunning = false;
    }
  };
  void run();
  // The timer must not keep a process alive that is stopping.
  setInterval(run, every).unref();
}
