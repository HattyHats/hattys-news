import {useState} from 'react'
export function SiteInfo(){
  const [message,setMessage]=useState('')
  async function share(){
    const url=location.href
    try{
      if(navigator.share)await navigator.share({title:document.title,url})
      else{await navigator.clipboard.writeText(url);setMessage('Link copied');setTimeout(()=>setMessage(''),2500)}
    }catch(error){
      if((error as Error).name!=='AbortError')window.prompt('Copy this link',url)
    }
  }
  return <footer className="site-info">
    <div><strong>Hatty’s News</strong><button onClick={share}>Share this page ↗</button><span role="status">{message}</span><a href="#main-feed">Back to top ↑</a></div>
    <details><summary>Sources &amp; editorial approach</summary>
      <p>Headlines and excerpts come from publisher feeds. Open the publisher link for the original reporting. We group related headlines using text similarity. Matches, country labels and wording comparisons can be incomplete or incorrect. Coverage counts measure volume. They do not establish accuracy.</p>
      <p>On supported browsers you can request on-device AI summaries. Check the linked reporting before relying on a summary. Prices may be delayed. Portfolio values are estimates.</p>
    </details>
    <details><summary>Privacy &amp; advertising</summary>
      <p>This browser stores preferences, saved stories, reading history, manual portfolio entries, alerts and quiz progress. Anyone with access to this browser profile may see those details. Clearing this site’s data erases local entries. Keep your own backup of portfolio information.</p>
      <p>The site requests news, market data, article text and community vote totals through online services. Votes are sent to the community service. External publishers, price providers, map and font services, and our ad partners TinyAdz and Affizy may receive network and browser information. Third-party scripts may access browser storage.</p>
      <p>Ads help support Hatty’s News. You can manage notification permissions and site data in your browser settings.</p>
    </details>
  </footer>
}
