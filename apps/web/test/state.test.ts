import {describe,expect,it,vi} from 'vitest';
import {dateText,numberText,changeFilter,filtersForRoute,filtersFromUrl,moneyText,periodPreset,tashkentDateTime} from '../src/app/state.js';

describe('owner dashboard scope',()=>{
 it('uses school totals for finance without changing nonfinancial branch scope',()=>{
  const filters=filtersFromUrl('?from=2026-10-01&to=2026-11-01&companyId=school-a&branchId=branch-a&surface=tenant');
  expect(filtersForRoute(filters,'payments')).toMatchObject({companyId:'school-a',branchId:'',surface:''});
  expect(filtersForRoute(filters,'usage')).toMatchObject({companyId:'school-a',branchId:'branch-a',surface:'tenant'});
 });
 it('clears a branch when its school changes and preserves date scope',()=>{
  const filters=filtersFromUrl('?from=2026-10-01&to=2026-11-01&companyId=school-a&branchId=branch-a');
  expect(changeFilter(filters,'companyId','school-b')).toMatchObject({companyId:'school-b',branchId:'',from:'2026-10-01',to:'2026-11-01'});
 });
 it('does not turn an unknown financial value into zero',()=>{
  expect(moneyText(null)).toBe('Ma’lumot yo‘q');
  expect(moneyText('0')).toBe('0 so‘m');
  expect(moneyText('900719925474099312345')).toContain('900');
 });
 it('defaults receipt time to the same Tashkent business day the form displays',()=>{
  expect(tashkentDateTime(new Date('2026-10-07T22:30:00Z'))).toBe('2026-10-08T03:30');
 });
 it('computes quick period presets as Tashkent half-open ranges',()=>{
  const now=new Date('2026-12-29T18:30:00Z');
  expect(periodPreset('7d',now)).toEqual({from:'2026-12-23',to:'2026-12-30'});
  expect(periodPreset('30d',now)).toEqual({from:'2026-11-30',to:'2026-12-30'});
  expect(periodPreset('current_month',now)).toEqual({from:'2026-12-01',to:'2027-01-01'});
  expect(periodPreset('previous_month',now)).toEqual({from:'2026-11-01',to:'2026-12-01'});
  expect(periodPreset('previous_month',new Date('2026-12-31T19:00:00Z'))).toEqual({from:'2026-12-01',to:'2027-01-01'});
  expect(periodPreset('previous_month',new Date('2025-12-31T19:00:00Z'))).toEqual({from:'2025-12-01',to:'2026-01-01'});
 });
});

describe('locale formatter reuse',()=>{
 it('retains exact legacy formatting for integer precision, signs, currencies and missing values',()=>{
  const format=new Intl.NumberFormat('uz-UZ');
  for(const value of ['0','-0','00012','-0012','900719925474099312345','-900719925474099312345']){
   expect(numberText(value)).toBe(format.format(BigInt(value)));
   for(const currency of ['UZS','USD','EUR',''])expect(moneyText(value,currency)).toBe(format.format(BigInt(value))+' '+(currency==='UZS'?'so‘m':currency));
  }
  for(const value of [0,-0,0.12345,-1.239,Number.MAX_SAFE_INTEGER,1e22])expect(numberText(value)).toBe(format.format(value));
  for(const value of [null,undefined,NaN,Infinity,-Infinity])expect(numberText(value)).toBe('Ma’lumot yo‘q');
  for(const value of ['', 'abc','1.5','1e9','+1',' 1']){expect(numberText(value)).toBe(value);expect(moneyText(value)).toBe('Ma’lumot yo‘q');}
  expect(moneyText(undefined)).toBe('Ma’lumot yo‘q');
 });
 it('retains date-only parsing, timezone aliases, DST, and errors',()=>{
  for(const timezone of ['Asia/Tashkent','UTC','Etc/UTC','America/New_York','US/Eastern','Asia/Kathmandu','Pacific/Apia']){
   for(const value of ['2026-12-31','2026-12-31T23:59:59Z','2026-03-08T06:59:00Z','2026-03-08T07:00:00Z','2026-11-01T05:59:00Z','2026-11-01T06:00:00Z','2026-02-30']){
    const date=new Date(value.length===10?`${value}T00:00:00+05:00`:value);
    expect(dateText(value,timezone)).toBe(new Intl.DateTimeFormat('uz-UZ',{timeZone:timezone,day:'numeric',month:'short',year:'numeric',...(value.length===10?{}:{hour:'2-digit',minute:'2-digit'})}).format(date));
   }
  }
  expect(dateText(null,'invalid-zone')).toBe('Ma’lumot yo‘q');
  expect(dateText(undefined)).toBe('Ma’lumot yo‘q');
  expect(dateText('')).toBe('Ma’lumot yo‘q');
  expect(dateText('bad','invalid-zone')).toBe('Noma’lum sana');
  expect(()=>dateText('2026-01-01','invalid-zone')).toThrow(RangeError);
 });
 it('reuses number and date formatters and bounds timezone churn',async()=>{
  vi.resetModules();
  const NumberFormat=Intl.NumberFormat;const DateTimeFormat=Intl.DateTimeFormat;
  const number=vi.spyOn(Intl,'NumberFormat').mockImplementation(function(...args){return new NumberFormat(...args);});
  const date=vi.spyOn(Intl,'DateTimeFormat').mockImplementation(function(...args){return new DateTimeFormat(...args);});
  try{
   const state=await import('../src/app/state.js');
   expect(state.numberText(null)).toBe('Ma’lumot yo‘q');
   expect(state.dateText('bad')).toBe('Noma’lum sana');
   expect(number).toHaveBeenCalledTimes(0);
   expect(date).toHaveBeenCalledTimes(0);
   state.numberText(1);state.moneyText('2');state.numberText('3');
   expect(number).toHaveBeenCalledTimes(1);
   const zones=['UTC','Asia/Tashkent','Asia/Kathmandu','Asia/Tokyo','Asia/Seoul','Asia/Dubai','Europe/London','Europe/Paris','Europe/Berlin','America/New_York','America/Los_Angeles','America/Chicago','Pacific/Apia','Pacific/Auckland','Africa/Cairo','Australia/Sydney'];
   for(const zone of zones){state.dateText('2026-01-01',zone);state.dateText('2026-01-02',zone);}
   expect(date).toHaveBeenCalledTimes(16);
   state.dateText('2026-01-01','UTC');
   expect(date).toHaveBeenCalledTimes(16);
   expect(()=>state.dateText('2026-01-01','invalid-zone')).toThrow(RangeError);
   expect(()=>state.dateText('2026-01-01','invalid-zone')).toThrow(RangeError);
   expect(date).toHaveBeenCalledTimes(18);
   state.dateText('2026-01-01T00:00:00Z','UTC');state.dateText('2026-01-02T00:00:00Z','UTC');
   expect(date).toHaveBeenCalledTimes(19);
   state.dateText('2026-01-01','Australia/Sydney');
   expect(date).toHaveBeenCalledTimes(19);
   state.dateText('2026-01-01','UTC');
   expect(date).toHaveBeenCalledTimes(20);
  }finally{number.mockRestore();date.mockRestore();}
 });
});
