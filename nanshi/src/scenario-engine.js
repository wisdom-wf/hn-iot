export function stageAtElapsed(scenario, elapsedMs) {
  if (!scenario?.stages?.length || elapsedMs < 0) return -1;
  let index = 0;
  for (let i = 1; i < scenario.stages.length; i++) {
    if (elapsedMs < scenario.stages[i].atMs) break;
    index = i;
  }
  return index;
}

export function routeProgress(scenario, elapsedMs) {
  const start = scenario.stages[2].atMs;
  const arrival = scenario.stages[3].atMs;
  if (elapsedMs <= start) return 0;
  if (elapsedMs >= arrival) return 1;
  return (elapsedMs - start) / (arrival - start);
}
