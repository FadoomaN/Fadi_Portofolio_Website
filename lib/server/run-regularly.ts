/** Runs a task now and then again and again, for as long as the application runs. A failure is logged, and the next run comes as usual. */
export function runRegularly(name: string, every: number, task: () => Promise<unknown>) {
  const run = () => task().catch((reason) => console.error(`${name} failed`, reason));
  void run();
  // The timer must not keep a process alive that is stopping.
  setInterval(run, every).unref();
}
