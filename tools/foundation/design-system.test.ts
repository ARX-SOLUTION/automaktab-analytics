import {expect,test} from 'vitest';
import {colorLiteralsOutsideRoot,designSystemViolations,fontSizeLiteralsOutsideRoot,resolveTokens,spacingLiteralsOutsideRoot} from '../check-design-system.js';

test('design system guard allows color literals only inside :root and resolves token chains',()=>{
 const css=':root{--a:#111111;--b:var(--a)}body{color:#222222;background:rgba(0,0,0,.5)}';
 expect(colorLiteralsOutsideRoot(css)).toEqual(['#222222','rgba(0,0,0,.5)']);
 expect(resolveTokens(css)).toEqual({'--a':'#111111','--b':'#111111'});
 expect(colorLiteralsOutsideRoot(':root{--a:#111111}body{color:var(--a)}')).toEqual([]);
});

test('design system guard rejects raw spacing and font-size literals outside :root',()=>{
 const css=':root{--space-1:.25rem;--type-body:.9375rem}body{gap:var(--space-1);padding:.5rem 1rem;margin:0 auto;font-size:var(--type-body)}p{font-size:14px}';
 expect(spacingLiteralsOutsideRoot(css)).toEqual(['padding:.5rem','padding:1rem']);
 expect(fontSizeLiteralsOutsideRoot(css)).toEqual(['14px']);
});

test('repository follows exactly one product design system',()=>{
 expect(designSystemViolations()).toEqual([]);
});
