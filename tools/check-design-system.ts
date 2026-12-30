import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';

const STYLESHEET='apps/web/src/app/styles.css';
const STYLING_DEPENDENCIES=/^(?:tailwindcss|styled-components|@emotion\/|sass|less|unocss|@vanilla-extract\/)/;
const COLOR_LITERAL=/#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)/g;

export function sha256(content:string|Buffer):string{return createHash('sha256').update(content).digest('hex');}

function walk(path:string,pattern:RegExp):string[]{
 if(!existsSync(path))return [];
 return readdirSync(path,{withFileTypes:true}).flatMap(entry=>{
  if(['node_modules','dist','build','.git'].includes(entry.name))return [];
  const full=join(path,entry.name);
  return entry.isDirectory()?walk(full,pattern):pattern.test(entry.name)?[full]:[];
 });
}

function splitRoot(css:string):{root:string;body:string}{
 const start=css.indexOf(':root{');
 if(start<0)return {root:'',body:css};
 let depth=0;
 for(let index=start+':root'.length;index<css.length;index++){
  if(css[index]==='{')depth++;
  if(css[index]==='}'&&--depth===0)return {root:css.slice(start,index+1),body:css.slice(0,start)+css.slice(index+1)};
 }
 return {root:'',body:css};
}

export function colorLiteralsOutsideRoot(css:string):string[]{return splitRoot(css).body.match(COLOR_LITERAL)??[];}

const SPACING_PROPERTY=/(?<![-\w])(?:padding|padding-top|padding-right|padding-bottom|padding-left|padding-inline|padding-block|margin|margin-top|margin-right|margin-bottom|margin-left|margin-inline|margin-block|gap|row-gap|column-gap|inset|top|right|bottom|left):([^;}]+)/g;
const LENGTH_LITERAL=/(?<![\w-])-?\d*\.?\d+(?:rem|px)\b/g;

export function spacingLiteralsOutsideRoot(css:string):string[]{
 const found:string[]=[];
 for(const match of splitRoot(css).body.matchAll(SPACING_PROPERTY))for(const literal of match[1].matchAll(LENGTH_LITERAL))found.push(`${match[0].split(':')[0]}:${literal[0]}`);
 return found;
}

export function fontSizeLiteralsOutsideRoot(css:string):string[]{
 return [...splitRoot(css).body.matchAll(/font-size:([^;}]+)/g)].flatMap(match=>match[1].match(LENGTH_LITERAL)??[]);
}

export function resolveTokens(css:string):Record<string,string>{
 const {root}=splitRoot(css);
 const raw:Record<string,string>={};
 for(const match of root.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi))raw[match[1]]=match[2].trim();
 const resolve=(name:string,seen:Set<string>):string=>{
  const value=raw[name];
  if(!value||seen.has(name))return '';
  const reference=value.match(/^var\((--[a-z0-9-]+)\)$/i);
  if(!reference)return value;
  return resolve(reference[1],new Set(seen).add(name));
 };
 return Object.fromEntries(Object.keys(raw).map(name=>[name,resolve(name,new Set())]));
}

export function designSystemViolations(root=process.cwd()):string[]{
 const violations:string[]=[];
 const absolute=(path:string)=>resolve(root,path);
 const report=(path:string)=>relative(root,path).replaceAll('\\','/');
 for(const file of [...walk(absolute('apps'),/\.(css|scss|sass|less)$/),...walk(absolute('packages'),/\.(css|scss|sass|less)$/)]){
  if(report(file)!==STYLESHEET)violations.push(`${report(file)}: second product stylesheet`);
 }
 if(!existsSync(absolute(STYLESHEET))){violations.push(`${STYLESHEET}: missing single product stylesheet`);return violations;}
 const css=readFileSync(absolute(STYLESHEET),'utf8');
 for(const literal of colorLiteralsOutsideRoot(css))violations.push(`${STYLESHEET}: color literal outside :root: ${literal}`);
 const tokens=resolveTokens(css);
 const defined=new Set(Object.keys(tokens));
 for(const match of css.matchAll(/var\((--[a-z0-9-]+)\)/g))if(!defined.has(match[1]))violations.push(`${STYLESHEET}: undefined token ${match[1]}`);
 for(const token of ['--space-5','--space-10','--space-12','--type-code','--type-chart-label','--type-chart-label-narrow'])if(!defined.has(token))violations.push(`${STYLESHEET}: missing required token ${token}`);
 for(const literal of spacingLiteralsOutsideRoot(css))violations.push(`${STYLESHEET}: spacing literal outside :root: ${literal}`);
 for(const literal of fontSizeLiteralsOutsideRoot(css))violations.push(`${STYLESHEET}: font-size literal outside :root: ${literal}`);
 for(const match of css.matchAll(/@font-face\s*\{([^}]*)\}/g))if(!/font-family\s*:\s*['"]DM Sans['"]/.test(match[1]))violations.push(`${STYLESHEET}: unexpected font face`);
 for(const file of walk(absolute('apps/web/src'),/\.tsx?$/)){
  const source=readFileSync(file,'utf8');
  if(/\bstyle\s*=/.test(source))violations.push(`${report(file)}: inline style attribute`);
  if(/#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\(/.test(source))violations.push(`${report(file)}: raw color literal in source`);
 }
 for(const file of walk(absolute('apps'),/package\.json$/).concat(walk(absolute('packages'),/package\.json$/),existsSync(absolute('package.json'))?[absolute('package.json')]:[])){
  const manifest=JSON.parse(readFileSync(file,'utf8')) as {dependencies?:Record<string,string>;devDependencies?:Record<string,string>};
  for(const name of Object.keys({...manifest.dependencies,...manifest.devDependencies}))if(STYLING_DEPENDENCIES.test(name))violations.push(`${report(file)}: second styling system ${name}`);
 }
 const fontDir=absolute('apps/web/public/fonts');
 const fonts=existsSync(fontDir)?readdirSync(fontDir).sort().join(', '):'';
 if(fonts!=='DM-Sans-variable.ttf, OFL.txt')violations.push(`apps/web/public/fonts: unexpected font assets (${fonts})`);
 const manifestPath=absolute('apps/web/src/design/manifest.json');
 const manifest=JSON.parse(readFileSync(manifestPath,'utf8')) as {version?:string;tokens?:string;typography?:{family?:string;file?:string;sha256?:string;licenseSha256?:string};sourceHashes?:Record<string,string>};
 if(manifest.version!=='automaktab-dark-2.0')violations.push('manifest: unexpected design version');
 if(!manifest.tokens||resolve(absolute('apps/web/src/design'),manifest.tokens)!==absolute(STYLESHEET))violations.push('manifest: tokens path must resolve to the single stylesheet');
 if(manifest.typography?.family!=='DM Sans')violations.push('manifest: typography family must be DM Sans');
 const fontFile=manifest.typography?.file?resolve(absolute('apps/web'),manifest.typography.file):'';
 if(!fontFile||!existsSync(fontFile)||sha256(readFileSync(fontFile))!==manifest.typography?.sha256)violations.push('manifest: font hash mismatch');
 const licenseFile=absolute('apps/web/public/fonts/OFL.txt');
 if(!existsSync(licenseFile)||sha256(readFileSync(licenseFile))!==manifest.typography?.licenseSha256)violations.push('manifest: font license hash mismatch');
 if(!manifest.sourceHashes||!Object.keys(manifest.sourceHashes).length)violations.push('manifest: source hashes missing');
 for(const [file,expected] of Object.entries(manifest.sourceHashes??{}))if(!existsSync(absolute(file))||sha256(readFileSync(absolute(file)))!==expected)violations.push(`manifest: stale source hash for ${file}`);
 const htmlFile=absolute('apps/web/index.html');
 const html=existsSync(htmlFile)?readFileSync(htmlFile,'utf8'):'';
 const theme=html.match(/<meta[^>]*name=["']theme-color["'][^>]*content=["'](#[0-9a-fA-F]{3,8})["'][^>]*>/)??html.match(/<meta[^>]*content=["'](#[0-9a-fA-F]{3,8})["'][^>]*name=["']theme-color["'][^>]*>/);
 if(!theme||theme[1].toLowerCase()!==tokens['--surface-canvas']?.toLowerCase())violations.push('apps/web/index.html: theme-color must equal the resolved --surface-canvas token');
 const htmlWithoutTheme=theme?html.replace(theme[0],''):html;
 if(/\bstyle\s*=/.test(html))violations.push('apps/web/index.html: inline style attribute');
 for(const literal of htmlWithoutTheme.match(COLOR_LITERAL)??[])violations.push(`apps/web/index.html: color literal outside theme-color: ${literal}`);
 const docVersion=manifest.version;
 for(const name of ['DS00-overview.md','DS01-color.md','DS02-typography-writing.md','DS03-spacing-radius-shadows.md','DS04-component-anatomy-behavior.md','DS05-controls-states.md']){
  const docPath=absolute(`docs/design/${name}`);
  const doc=existsSync(docPath)?readFileSync(docPath,'utf8'):'';
  const version=doc.match(/^Version:\s*`([^`]+)`/m)?.[1];
  if(version!==docVersion)violations.push(`docs/design/${name}: version ${version??'missing'} does not match manifest ${docVersion}`);
 }
 return violations;
}

if(process.argv[1]?.endsWith('/check-design-system.ts')){
 const violations=designSystemViolations();
 if(violations.length){console.error('DESIGN_SYSTEM_VIOLATION\n'+violations.join('\n'));process.exit(1);}
 console.log('PASS single design system (automaktab-dark-2.0)');
}
