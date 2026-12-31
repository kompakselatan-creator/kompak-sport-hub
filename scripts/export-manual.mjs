import {writeFile} from 'node:fs/promises';
import {manualContent,manualPath} from './manual-content.mjs';
await writeFile(manualPath(),manualContent());
console.log('Pedoman diekspor dari sumber yang sama:',manualPath());
