import type {AppMode} from '../types'
export const questions:Record<string,string[]>={
  Bitcoin:['What gets cut in half?','Existing balances','New coins per block','New coins per block'],
  Cardano:['Who votes on governance proposals for delegators?','Delegated representatives','Exchanges','Delegated representatives'],
  Stablecoins:['What helps explain a peg?','The logo','Redemption rules','Redemption rules'],
  Ethereum:['Can the same gas usage cost different amounts?','Yes','No','Yes'],
  Solana:['Who checks transactions?','Validators','News outlets','Validators'],
  Inflation:['Does slower inflation always mean lower prices?','Yes','No','No'],
  AI:['What does a benchmark measure?','Specific tasks','Every possible use','Specific tasks'],
  Elections:['What matters when comparing polls?','The survey dates','The headline font','The survey dates'],
  Chips:['What are GPUs good at?','Parallel calculations','Storing passwords','Parallel calculations'],
  Software:['Is a free download always open source?','Yes','No','No']
}
export const lessons:Record<AppMode,[string,string,string,RegExp][]>={
  crypto:[
    ['Ethereum','Why do gas fees vary?', 'A transaction uses computational work measured in gas. The price per gas unit changes with demand. Two transfers can use the same amount of gas and still cost different amounts.',/ethereum|\beth\b/i],
    ['Solana','What is a validator?', 'A validator checks transactions against network rules. Validators also vote on which blocks belong in the chain. Counting transactions alone tells you little about how many independent operators participate.',/solana|\bsol\b/i],
    ['Bitcoin','What does a halving actually halve?', 'The number of new bitcoins miners earn per block gets cut in half. Existing balances stay the same. When you see a supply headline, check whether it describes coins already in circulation or new coins entering the market.',/bitcoin|\bbtc\b/i],
    ['Cardano','What are you voting on when you delegate?', 'A stake pool helps produce blocks. A delegated representative votes on governance proposals. Cardano lets you choose those roles separately. Look for who proposed a change, who voted and when it takes effect.',/cardano|\bada\b/i],
    ['Stablecoins','What keeps a dollar token near a dollar?', 'The first question is who can exchange a token for a dollar. Then check the assets backing it, how often those reserves are reported and what happens when lots of holders want out at once.',/stablecoin|usdc|usdt|tether/i]
  ],
  world:[
    ['Chips','Why do graphics chips show up in AI headlines?', 'GPUs can run many similar calculations in parallel. Training a neural network involves large groups of those calculations. Memory capacity and the connections between chips can matter as much as raw speed.',/nvidia|gpu|chips?|semiconductor/i],
    ['Software','What does open source mean?', 'An open source license allows people to inspect, use, change and share software under its terms. A free download alone tells you nothing about permission to change the code.',/software|open source|github/i],
    ['Inflation','Can prices rise while inflation falls?', 'Yes. A basket that goes from $100 to $110 rises 10%. If it reaches $115.50 a year later, inflation has slowed to 5% and the same basket still costs more. Check the time period before comparing headlines.',/inflation|prices|economy/i],
    ['AI','What does a benchmark tell us?', 'A benchmark compares performance on a particular set of tasks. Look for the test questions, tools available to each model and who ran the test. A score alone says little about your own workflow.',/\bai\b|artificial intelligence|openai|anthropic/i],
    ['Elections','How far apart are those polls?', 'Start with the dates, who was surveyed and the margin of error. Two polls can cover different groups even in the same place. Check whether both asked likely voters, registered voters or all adults.',/election|polling|voters/i]
  ]
}

export const catalog=[...lessons.crypto,...lessons.world]
