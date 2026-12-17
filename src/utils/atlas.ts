import type {Article} from '../types';
type Shape={properties:{name:string};type:string;arcs:number[][]|number[][][]};
type Atlas={arcs:number[][][];transform:{scale:number[],translate:number[]};objects:{countries:{geometries:Shape[]}}};
export type Country={name:string;path:string};
const labels:Record<string,string>={
  'United States of America':'United States','Dem. Rep. Congo':'Democratic Republic of the Congo',
  'Central African Rep.':'Central African Republic','Dominican Rep.':'Dominican Republic','W. Sahara':'Western Sahara',
  'Eq. Guinea':'Equatorial Guinea','S. Sudan':'South Sudan','Bosnia and Herz.':'Bosnia and Herzegovina',
  'Solomon Is.':'Solomon Islands','Timor-Leste':'East Timor','Czechia':'Czech Republic','eSwatini':'Eswatini',
  'Macedonia':'North Macedonia','N. Cyprus':'Northern Cyprus'
};
// Decode TopoJSON delta coordinates. Negative references traverse an arc in reverse.
export function countryPaths(data:Atlas):Country[]{
  const {scale,translate}=data.transform;
  const arcs=data.arcs.map(arc=>{
    let x=0,y=0;
    return arc.map(([dx,dy])=>{
      const lon=(x+=dx)*scale[0]+translate[0],lat=(y+=dy)*scale[1]+translate[1];
      return [(180+lon)*2,(86-lat)*2];
    });
  });
  function ring(ids:number[]){
    const points=ids.flatMap((id,i)=>{
      const arc=id<0?[...arcs[~id]].reverse():arcs[id];
      return i?arc.slice(1):arc;
    });
    // A ring crossing 180 degrees belongs on the two edges, never across the ocean.
    let previous=points[0][0];
    const unwrapped=points.map(([x,y])=>{
      x+=720*Math.round((previous-x)/720);
      previous=x;
      return [x,y];
    });
    const draw=(dx:number)=>'M'+unwrapped.map(([x,y])=>(x+dx).toFixed(1)+','+y.toFixed(1)).join('L')+'Z';
    return draw(0)+(unwrapped.some(([x])=>x<0)?draw(720):'')+(unwrapped.some(([x])=>x>720)?draw(-720):'');
  }
  return data.objects.countries.geometries.filter(g=>g.properties.name!=='Antarctica').map(g=>{
    const rings=g.type==='Polygon'?g.arcs as number[][]:(g.arcs as number[][][]).flat();
    return {name:labels[g.properties.name]||g.properties.name,path:rings.map(ring).join('')};
  });
}
const aliases:Record<string,string>={
  'United States':'American|Americans|Washington DC|White House|Pentagon',
  'United Kingdom':'Britain|British|England|Scotland|Wales|London',
  Russia:'Russian|Russians|Moscow|Kremlin',Ukraine:'Ukrainian|Ukrainians|Kyiv|Kiev',
  China:'Chinese|Beijing',Taiwan:'Taiwanese|Taipei',Japan:'Japanese|Tokyo',
  Israel:'Israeli|Israelis|Tel Aviv',Palestine:'Palestinian|Palestinians|Gaza|West Bank',
  Iran:'Iranian|Iranians|Tehran',Lebanon:'Lebanese|Beirut',Syria:'Syrian|Damascus',
  'South Korea':'Seoul|South Korean','North Korea':'Pyongyang|North Korean',
  India:'Indian|New Delhi',Pakistan:'Pakistani|Islamabad',Germany:'German|Berlin',France:'French|Paris',
  Spain:'Spanish|Madrid',Turkey:'Turkish|Ankara|Istanbul|T\u00fcrkiye',Italy:'Italian|Rome',
  Canada:'Canadian|Ottawa',Mexico:'Mexican',Brazil:'Brazilian',Australia:'Australian|Sydney',
  'Saudi Arabia':'Saudi|Riyadh','United Arab Emirates':'UAE|Dubai|Abu Dhabi',
  'Democratic Republic of the Congo':'DR Congo|DRC','Czech Republic':'Czechia',
  Egypt:'Egyptian|Cairo',Sudan:'Khartoum',Nigeria:'Nigerian',Indonesia:'Indonesian',
  Myanmar:'Burma',Bangladesh:'Dhaka',Venezuela:'Venezuelan|Caracas',Thailand:'Thai|Bangkok'
};
const countries=new Intl.DisplayNames(['en'],{type:'region'});
export const extras=[...Object.keys(aliases),...'AF AL DZ AO AR AM AT AZ BH BY BE BZ BJ BT BO BA BW BN BG BF BI KH CM CF TD CL CO CR HR CU CY DK EC SV EE ET FI GH GR GT GN HT HN HU IS IQ IE JO KZ KE KW KG LA LV LY LT MG MY ML MR MD MN MA MZ NA NP NL NZ NI NE NO OM PA PY PE PH PL PT QA RO RW SN RS SG SK SI SO ZA SS LK SE CH TJ TZ TN TM UG UY UZ VN YE ZM ZW MT MV BB LU VA'.split(' ').map(s=>countries.of(s)!)];
export function countryIndex(names:string[],articles:Article[]){
  const items=articles.map(a=>({a,text:a.title+' '+(a.snippet||'')}));
  const result=new Map<string,Article[]>();
  for(const name of new Set(names)){
    const literal=name.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');
    const pattern=new RegExp('\\b(?:'+literal+(aliases[name]?'|'+aliases[name]:'')+')\\b','i');
    result.set(name,items.filter(({text})=>
      (name==='United States'&&/\bU\.?S(?:\.?A)?\b/.test(text))||
      (name==='United Kingdom'&&/\bU\.?K\b/.test(text))||
      pattern.test(name==='Sudan'?text.replace(/\bSouth Sudan\b/gi,''):text)
    ).map(i=>i.a));
  }
  return result;
}
