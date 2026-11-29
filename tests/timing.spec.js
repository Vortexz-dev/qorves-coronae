import {test,expect} from '@playwright/test';
import {elapsedSeconds} from '../src/timing.js';
test('queued frame before resume cannot reverse gravity or simulation time',()=>{
 expect(elapsedSeconds(1500,2400)).toBe(0);
 expect(elapsedSeconds(2416,2400)).toBe(.016);
});
