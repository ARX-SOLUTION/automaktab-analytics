import {expect,it} from 'vitest';
import {csvCell,toCsv} from '../src/app/csv.js';
it('neutralizes spreadsheet formulas and quotes CSV cells',()=>{
 expect(csvCell('=1+1')).toBe("'=1+1");
 expect(csvCell('+cmd')).toBe("'+cmd");
 expect(csvCell('-2')).toBe("'-2");
 expect(csvCell('@x')).toBe("'@x");
 expect(csvCell('a,b')).toBe('"a,b"');
 expect(csvCell('say "hi"')).toBe('"say ""hi"""');
 expect(toCsv([{name:'School',count:'2'}])).toBe('name,count\r\nSchool,2\r\n');
});
