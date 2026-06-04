import { solveCSP } from './utils/scheduler.js';

self.onmessage = function (e) {
  const data = e.data;
  
  try {
    const result = solveCSP(data, (steps, total, assigned) => {
      self.postMessage({
        type: 'progress',
        steps,
        total,
        assigned
      });
    });
    
    self.postMessage({
      type: 'result',
      result
    });
  } catch (error) {
    self.postMessage({
      type: 'error',
      error: error.message
    });
  }
};
