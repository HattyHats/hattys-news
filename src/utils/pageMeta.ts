import type {AppMode,Article} from '../types';
export function pageMeta(mode:AppMode,story:Article|null,tech=false,hub=''){
  const world=mode==='world';
  const [section,key]=hub.split(':')
  const name=section==='coin'?key+' price, chart & news':section==='learn'?(key?key+' | ':'')+'Learn With Hatty':section==='sources'?'Source breakdown':section==='markets'?'Crypto watchlist':''
  const title=(story?.title || name || (tech?'AI & Technology':world?'World News & Global Coverage':'Crypto News & Live Prices'))+" | Hatty's News";
  const description=story?(story.src+' - '+(story.snippet||story.title)).replace(/\s+/g,' ').trim().slice(0,160):
    section==='coin'?'Track '+key+' in USD, view price history and find related news and price alerts.':
    section==='learn'?'Explore lessons and quizzes on cryptocurrencies, AI and global news.':
    section==='sources'?'See how much each publisher contributes to this edition over the past day.':
    tech?'Follow AI, software, chips and technology news from multiple publishers.':
    world?'Explore world news by country, compare headlines from different publishers and read the latest morning and evening editions.':
    "Track live crypto prices, compare coverage, explore market charts and read morning and evening briefings from Hatty's News.";
  const url=new URL('https://hattynews.org/');
  if(world)url.searchParams.set('mode','world');
  if(tech&&!story)url.searchParams.set('edition','tech');
  if(!story&&name){
    if(!world)url.searchParams.set('mode','crypto')
    url.searchParams.set(key?(section==='coin'?'coin':'lesson'):'desk',key||section)
  }
  if(story){if(!world)url.searchParams.set('mode','crypto');url.searchParams.set('story',story.id);url.searchParams.set('page','story')}
  return {title,description,url:url.href};
}
export function updatePageMeta(mode:AppMode,story:Article|null,tech=false,hub=''){
  const {title,description,url}=pageMeta(mode,story,tech,hub);
  document.title=title;
  for(const [key,value] of Object.entries({title,description,'og:title':title,'og:description':description,
    'og:url':url,'twitter:title':title,'twitter:description':description})){
    document.querySelectorAll('meta[property="'+key+'"],meta[name="'+key+'"]').forEach(node=>node.setAttribute('content',value));
  }
  document.querySelector('link[rel=canonical]')?.setAttribute('href',url);
}
