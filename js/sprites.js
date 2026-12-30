// Pixel art as text. Creatures are left halves (7 wide, 14 tall), mirrored when drawn.
const PAL = {
  k: '#1a1018', w: '#f3e6d0', W: '#ffffff', v: '#c9b59f', g: '#9d97a3', G: '#5f5968', r: '#d8433f', R: '#8a2430',
  o: '#ff8a3d', O: '#b94a22', y: '#ffdf4f', Y: '#c08f22', b: '#86d0ff', B: '#3a7cab', t: '#49b3a2', T: '#216a69',
  p: '#a86a9a', P: '#64405f', n: '#a8703f', N: '#6b4229', e: '#a5cf5a', E: '#5b8a3a', s: '#f0b98d', m: '#bff5e4', M: '#5fb8a6',
};
const HALF = {
  hero: `.....rr|....rrr|...rrrr|...rkkk|..rrksk|..rrkkk|...rRRR|..RrrRR|.gRrrrr|.gwRrrn|.sgRrny|...Rrrr|...Nn..|...NN..`,
  ranger: `.......|....Eee|...Eeee|..Eeeee|..Eesss|..Eesks|...Esss|..EeEnn|.sEeenE|.sEeeny|.s.eeNN|...NnnN|...nn..|..NNN..`,
  mage: `......b|.....bb|....Bbb|...Bbbb|...Bbyy|BBbbbbb|...ssks|...swww|..Bwwww|.bBbwww|.sBbbww|..Bbbby|..Bbbbb|.BBBbbb`,
  rogue: `.......|....PPP|...Pppp|..Ppppp|..Pkkkk|..PkWkk|..Ppppp|...Prrr|..GPprr|.gGPppp|.W.PpGy|.W.GGGG|...GG..|..GGG..`,
  tamer: `..nn...|..nNnnn|..nnnnn|..nwwww|..nssss|..nskss|..nssss|...wwww|..nwnnn|.snnnnE|.snNnyE|...NnnN|...nn..|..NNN..`,
  berserker: `.w.....|.wv.GGG|..vGggg|...gggg|...ssss|...skss|...oooo|..soOoo|.sssooo|.ssssos|.s.ssss|...NnnN|...RR..|..NNN..`,
  rat: `.......|.......|.nn....|.nsn...|.nnnnnn|..nnnnn|..nrnnn|..nnnnn|...nnnw|..NnnnN|.NNnnnn|.NNnnvv|..NNnvv|..s.s..`,
  bat: `.......|.......|P.....P|PP...PP|pPP..pp|pPPPppp|PpPPpyp|P.PPppp|..P.Ppw|....PPp|.....PP|......P|.......|.......`,
  skeleton: `...wwww|..wwwww|..wwwww|..wkkww|..wkrwk|...wwww|...wkwk|.....vv|..wwvww|.w..vww|.w.vvww|.v...vv|...ww..|..vv...`,
  slime: `.......|.......|.......|.....ee|...eeee|..eeeWe|..eeeee|.eeekke|.eeekke|.eeeeee|EeeeekK|Eeeeeee|EEEeeee|.EEEEEE`,
  crab: `.......|.......|gg.....|gGg..w.|gg...k.|.g...g.|.ggGggg|..gGggg|.GgggGg|GGggggg|G.GgggG|.GGGggg|G..GGGG|.G.G...`,
  toad: `.......|.......|..ee...|.eyye..|.eykeee|.eeeeee|.eeeeee|.eRRRRR|.EeeRRR|EEeeeww|EeEewww|EeEewww|EEEEeww|eee.EEE`,
  drowned: `...TTTT|..TTttt|..Ttttt|..tkktt|..tkytt|...tttk|...Tttt|..TTTtt|.tTTnnT|.t.TnTT|.t.TTTT|.T.TT.T|...tt..|..TT...`,
  imp: `.o.....|.oo....|..Oo...|..OOOOO|..OrrOO|..OykOO|..OOOOO|P..OwkO|PP.OOOO|PPPOOoo|.PPOOoo|...OOOO|...O.O.|..kk...`,
  golem: `...GGGG|...GggG|...GooG|.GGGGGG|GGgGGGG|GggGGoo|GgGGooy|gg.GGoo|gG.GGGG|gg.GgGG|GG.GgG.|...GG..|..GgG..|..GGG..`,
  hound: `.......|.G.....|.GG....|.GgG...|.GGgGGG|.GGGGGG|.GooGGG|..GGGgg|..GGggk|.GGGgww|GGGGGrr|GgGGGGG|GG.GG.G|gg.gg..`,
  wisp: `.......|......W|.....WW|....Wbb|...Wbbb|..Wbbbb|..WbBBb|..WbBBb|..Wbbbb|...Wbbb|..W.Wbb|....W.W|.....W.|.......`,
  knight: `....rP.|...PPPP|..PPppp|..PPPPP|..PkkkP|..PkWkk|..PPPPP|.gGPPPp|gGGPPpp|gG.PPpP|gg.PPPP|.w.PPpP|...PP..|..GGG..`,
  eye: `.......|....PPP|..PPppp|.PPwwww|.Pwwwww|PPwwrrr|Ppwwrkk|Ppwwrkk|PPwwrrr|.Pwwwww|.PPwwww|..PPppp|.P.PPPP|P..P..P`,
  wolf: `.......|.v.....|.vv....|.vwv...|.vwwvvv|.vwwwww|.vwkwww|..wwwww|..wwwwk|...wwww|..vvwwr|.vwvwww|.vw.vww|.ww.ww.`,
  drake: `.......|..y....|..yy...|..oooo.|.oooooo|.ooykoo|.oooooo|O.ooyyo|OO.oyyy|OOOooyy|.OOoyyy|..ooyyy|..oo.oo|..kk.k.`,
  owl: `.......|..b....|..bb..b|..bWWWb|.bWWWWW|.WWyyWW|.WykyWW|.WWyyWo|.bWWWWW|bbWWbWb|bbWbWbW|bbWWbWb|.bWWWWW|...oo..`,
  fox: `.......|.y.....|.yy....|.yYy...|.yYyyyy|.yyyyyy|.yykyyy|.wwyyyy|..wwwyk|...wwww|..yyyww|.yyyyww|.yy.yyw|.kk.kk.`,
  mossgolem: `...eeee|..eeeee|..gEeeE|..ggggg|..gmkgg|..ggggg|.eeGggg|eeggGGG|eg.gggg|gg.geeg|gg.gegg|GG.gggg|...gg..|..GGG..`,
  spider: `.......|.......|.......|.P.....|P.P....|P..P.PP|P.P.PPp|.P.PPpp|P..PPPp|.PPPrPr|P.PPPPP|P.P.wkk|..P..w.|..P....`,
  shroom: `.......|...rrrr|..rrwwr|.rrrwwr|rwwrrrr|rwwrrww|rrrrrww|RRRRRRR|...wwww|...wkww|...wkww|...wwww|..vwwww|..vvwww`,
  beetle: `......g|......g|.....gg|....TTT|...TyTT|..TTTTT|.TttttT|TTttttk|.Tttttk|TTttttk|.TTtttk|T.TTttk|..T.TTT|.T..T..`,
  moth: `.......|.....n.|....n..|pp...vv|pppp.vw|pyyppvk|pykypvw|pyyppvv|.ppppnn|..Ppnnn|.PPP.nn|.PpP.nn|..P...n|.......`,
  sentry: `......y|....YYY|...YyyY|...Ybbb|...YbWb|...YYYY|..GYYYY|.YYyyyY|.YGyYYY|.Y.yYbb|.g.YYYY|...GYYG|...YY..|..YYY..`,
  mote: `......y|......y|.....yy|.....yW|y..yyWW|.yyyWWW|..yWkWW|..yWkWW|.yyyWWW|y..yyWW|.....yW|.....yy|......y|......y`,
  duelist: `......r|....BBB|..BBBBB|...yyyy|...ykyy|...yyyy|....vww|..BBbwb|.BBBbby|.sBBbbb|.sBBBby|..BBBBb|...kk..|..kkk..`,
  brood: `..P....|.P.P...|P...PPP|P..PPpp|..PPpyp|PPPPppp|P.PPPpy|..PPPPp|PPPrPrP|P.PPPPr|P.PrPPP|..PPwkk|.P..w.k|P...w..`,
  astronomer: `......y|.....By|....BBB|....ByB|...BBBB|..yyyyy|...kkkk|...kWkk|..Bkkkk|.BBbBBy|bBBBbBB|W.BBBBy|b.BbBBB|..BBBBB`,
  king: `..y..y.|..yy.yy|..yyyyr|..wwwww|..wkkww|..wkokk|...wwww|.RRwkwk|RRRRrrw|RwRRryr|RwRRrrr|.vRRryr|.RRRrrr|RRRRRRR`,
  maw: `.t....t|.Tt..Tt|TTTtttt|TttyyTt|TtyykTt|Ttttttt|TwtwtwT|TkkkkkR|TkkRRRR|TwkwRRR|TTwtwtw|.TTTttt|T.TTTTT|TT.T.TT`,
  titan: `..OOggg|..OgGGG|..gGyyG|GGgGGGG|ggGGGkk|ggOGGoo|gGOGoyy|gG.Goyy|gg.OGoo|OO.GGGG|oO.GgGG|...GgG.|..OGg..|..GGGG.`,
  hollow: `...kkkk|..kkkkk|.kkWWWW|.kWWWWW|.kWkkWW|.kWkmWk|.kWWWWW|kkkWWkW|kkkkWWW|kGkkkkk|kGkGkkm|kkkGkkk|kk.kGkk|k..k..k`,
};
// weapon icons: 12x12. c/d = type colour and its shade, h/i = handle
const ICON = {
  sword: `.........ccc|........cccd|.......cccd.|......cccd..|.....cccd...|.h..ccd.....|.hhccd......|..hhd.......|..ihh.......|.ii.hh......|ii..........|i...........`,
  axe: `....cccc....|...cccccc...|..cccccchi..|...dcccih...|....ddhicc..|.....hidccc.|....hi.dcccc|...hi...dccc|..hi.....dcc|.hi.......d.|hi..........|i...........`,
  dagger: `............|.........cc.|........ccd.|.......ccd..|......ccd...|..h..ccd....|...hccd.....|...hhd......|..hihh......|.hi..hh.....|hi..........|............`,
  spear: `........cccc|.......ccccc|........cccd|.......hiccd|......hi.cd.|.....hi.....|....hi......|...hi.......|..hi........|.hi.........|hi..........|i...........`,
  wand: `.......cc...|......cccc..|.....ccWWcc.|.....ccWccc.|......cccd..|.....h.dd...|....hi......|...hi.......|..hi........|.hi.........|hi..........|i...........`,
  hammer: `.....cc.....|....cccc....|...ccccccc..|..ccccccccc.|...dccccccc.|....ddcccccc|.....hdcccc.|....hi.ddc..|...hi...d...|..hi........|.hi.........|hi..........`,
  rod: `.......cc..c|......cc..c.|.....cccccc.|......cccdc.|.....h.cccc.|....hi.c.cc.|...hi..c....|..hi........|.hi.........|hi..........|i...........|............`,
  flail: `......iiii..|.....i....i.|....h.....i.|...hi....c..|..hi...ccccc|.hi....cWccc|hi....ccccdc|i.....cccddc|.......cccc.|......c.cc.c|............|............`,
};
const ITEM = {
  potion: `............|....nnnn....|.....vv.....|.....vv.....|....vrrv....|...vrrrrv...|..vrrWrrrv..|..vrWrrrrv..|..vrrrrrrv..|..vRrrrrRv..|...vRRRRv...|....vvvv....`,
  cage: `....gggg....|..gggggggg..|.gggggggggg.|.g..g..g..g.|.g..g..g..g.|.g..g..g..g.|.g..g..g..g.|.g..g..g..g.|.g..g..g..g.|.g..g..g..g.|.gggggggggg.|.GGGGGGGGGG.`,
  bandage: `........ss..|.......ssss.|......ssnsss|.....ssssnss|....wwsssss.|...wwwwsss..|..swwwwws...|.sssswww....|ssnsssw.....|sssnsss.....|.ssssN......|..ssN.......`,
  bomb: `.......oy...|......n..o..|.....nn.....|....GGGG....|...GGGGGG...|..GWgGGGGG..|..GgGGGGGG..|..GGGGGGGP..|..GGGGGGPP..|...GGGGPP...|....PPPP....|............`,
  acid: `............|....nnnn....|.....vv.....|.....vv.....|....veev....|...veeeev...|..veeWeeev..|..veWeeeev..|..veeeeeev..|..vEeeeeEv..|...vEEEEv...|....vvvv....`,
  smoke: `............|.....vvv....|...vWWWvv...|..vWWWWWvv..|.vvWWWWvvgv.|.vWWWWWWvvg.|vWWWvWWWWvvg|vWWvWWWWvvvg|.vvvvWWvvvg.|..ggvvvvgg..|....gggg....|............`,
  blink: `.....pp.....|....pWpp....|...pWWppP...|...pWpppP...|..pWWpppPP..|..pWppppPP..|..ppppppPP..|...ppppPP...|...pppPPP...|....ppPP....|.....PP.....|............`,
  stone: `............|.....mm.....|....mmmm....|...mWmmMm...|..mWmmmMMm..|..mmmmmMMm..|..mmmmmMMm..|...mmmMMm...|....mmMm....|.....MM.....|............|............`,
  gold: `............|............|....yyyy....|...yyyyyy...|..yyYYyyyy..|..yYyyyyyy..|..yYyyyyYy..|..yyyyyYYy..|...yyyYYy...|....YYYY....|............|............`,
  chest: `............|............|..nnnnnnnn..|.nnnnnnnnnn.|.nNNNNNNNNn.|.yyyyyyyyyy.|.NNNNyyNNNN.|.nnnnykynnn.|.nnnnyynnnn.|.nnnnnnnnnn.|.NNNNNNNNNN.|............`,
  barrel: `...nnnnnn...|..nNNNNNNn..|..gggggggg..|.nnnnnnnnnn.|.nnnrrrrnnN.|.nnrryorrnN.|.nnrryyrrnN.|.nnnrrrrnnN.|.nnnnnnnnNN.|..gggggggG..|..nnnnnnNN..|...NNNNNN...`,
  spikes: `............|..w......w..|..w......w..|.wwg....wwg.|.wwG.w..wwG.|.wgG.w..wgG.|....wwg.....|..w.wwG..w..|..w.wgG..w..|.wwg....wwg.|.wwG....wwG.|.wgG....wgG.`,
  altar: `.....pp.....|....pppp....|....pWWp....|...ppWWpp...|....pppp....|.....PP.....|..gggggggg..|...GggggG...|....gGGg....|....gGGg....|..gggggggg..|..GGGGGGGG..`,
  shrine: `.....mm.....|....mWWm....|....mWWm....|.....mm.....|..gggggggg..|...gGGGGg...|....gGGg....|....gGGg....|....gGGg....|...gGGGGg...|..gggggggg..|..GGGGGGGG..`,
};
// attribute and upgrade icons, 11x11
Object.assign(ITEM, {
  gear: `....ggg....|.g..ggg..g.|.ggggggggg.|..ggGGGgg..|ggggG.Ggggg|gggG...Gggg|ggggG.Ggggg|..ggGGGgg..|.ggggggggg.|.g..ggg..g.|....ggg....`,
  heart: `...........|..rr...rr..|.rrrr.rrrr.|.rWrrrrrrr.|.rrrrrrrrR.|.rrrrrrrrR.|..rrrrrrR..|...rrrrR...|....rrR....|.....R.....|...........`,
  shield: `.vvvvvvvvv.|.vwwwwGGGv.|.vwwwwGGGv.|.vwwwwGGGv.|.vwwwwGGGv.|.vwwwwGGGv.|..vwwwGGv..|..vwwwGGv..|...vwwGv...|....vGv....|.....v.....`,
  boot: `...nnnn....|...nnnN....|v..nnnN....|...nnnN....|vv.nnnN....|...nnnnn...|v..nnnnnnn.|...nnnnnnnn|...NNNNNNNN|...vv...vvv|...........`,
  target: `....rrr....|..rrwwwrr..|.rwwwwwwwr.|.rwwrrrwwr.|rwwrwwwrwwr|rwwrwrwrwwr|rwwrwwwrwwr|.rwwrrrwwr.|.rwwwwwwwr.|..rrwwwrr..|....rrr....`,
  arrows: `......www..|.......ww..|..ww..n.w..|...w.n.....|..n.n...www|.n.n.....ww|n.n...ww.nw|.n...n.w.n.|....n.n..n.|...n.n..n..|..n.n..n...`,
  nova: `.....y.....|.b...y...o.|..b..y..o..|...b...o...|.....W.....|yyy.WWW.yyy|.....W.....|...o...b...|..o..y..b..|.o...y...b.|.....y.....`,
  mask: `...........|.pp.....pp.|.ppppppppp.|ppppppppppp|ppWWpppWWpp|ppkWWpWWkpp|.pppppppppP|.ppppPppppP|..ppP.PppP.|...........|...........`,
  paw: `...nn.nn...|...nn.nn...|nn.nn.nn.nn|nn.......nn|nn..nnn..nn|...nnnnn...|..nnnnnnn..|..nnnnnnnN.|..nnnnnnN..|...nn.nn...|...........`,
  rage: `.....r.....|....rr...r.|.r..rrr..r.|.rr.rorr.rr|.rrrroorrrr|rrroroooror|rrooooyooor|rrooyyyyoor|.rooyWyyor.|..royWyor..|...rryrr...`,
  meteor: `.........oo|.......ooo.|......ooy..|.o..oooy...|...ooyy....|..nNNoy....|.nNNNNo....|.NNnNNN....|.NNNNNN....|..NNNN.....|...........`,
  skull: `..wwwwwww..|.wwwwwwwww.|.wwwwwwwww.|.wkkwwwkkw.|.wkkwwwkkw.|.wwwwkwwww.|..wwwwwww..|...wkwkw...|...wkwkw...|...........|...........`,
  shard: `.....b.....|....bbb....|....bWb....|...bbWbb...|...bWWbB...|..bbWbbB...|..bWbbBB.b.|..bbbbB.bbB|...bbBB.bB.|....bB..b..|...........`,
  cloud: `...........|....ggg....|..gggggg...|.gggggggg..|ggggggggggg|.GGGGGGGGG.|....yy.....|...yyy.....|..yyyyy....|....yy.....|...y.......`,
  blades: `w.........w|ww.......ww|.ww.....ww.|..ww...ww..|...ww.ww...|....www....|....www....|.n.ww.ww.n.|..nw...wn..|..nn...nn..|.n..n.n..n.`,
  spiral: `...ppppp...|..p.....p..|.p..ppp..p.|p..p...p..p|p.p..p..p.p|p.p.p...p.p|p.p.p..p..p|p..p.pp..p.|.p......p..|..pppppp...|...........`,
  scythe: `..wwwwww...|.wwwwwwww..|.ww...wwwn.|.w......nn.|.......nn..|......nn...|.....nn....|....nn.....|...nn......|..nn.......|.nn........`,
  wing: `.........ww|.......wwww|.....wwwww.|...wwwwvww.|..wwwwvww..|.wwwwvwww..|.wwwvwww...|wwwvwww....|wwvwww.....|.wvw.......|..w........`,
  drop: `.....r.....|.....r.....|....rrr....|....rrr....|...rrrrr...|..rrrrrrr..|..rWrrrrR..|..rWrrrrR..|..rrrrrRR..|...rrRRR...|....RRR....`,
  flake: `.....b.....|.b..bbb..b.|..b..b..b..|...b.b.b...|.b..bWb..b.|bbbbWWWbbbb|.b..bWb..b.|...b.b.b...|..b..b..b..|.b..bbb..b.|.....b.....`,
  whirl: `....wwww...|..www..ww..|.ww.....w..|.w..vvv....|ww.vv.vv..w|w..v...v.ww|w..vv.vv.w.|....vvv.ww.|..w....ww..|..wwwwww...|....ww.....`,
  meat: `...........|.....oooo..|....oooooo.|...ooOoooo.|...ooooooO.|...oooooOO.|....oooOO..|...voOOO...|..vv.......|wvv........|.w.........`,
  comet: `........y.y|......y..y.|.......yy.y|....oooyy..|...oyyyo.y.|..oyWWyyo..|..oyWWWyo..|..oyyWWyo..|...oyyyo...|....ooo....|...........`,
  hail: `.n...n...n.|.n...n...n.|.n...n...n.|www..n..www|.w..www..w.|.....w.....|...n...n...|...n...n...|...n...n...|..www.www..|...w...w...`,
  hoof: `..nnn.nnn..|.nnnn.nnnn.|.nnnn.nnnn.|nnnnn.nnnnn|nnnnn.nnnnn|nnnnN.nnnnN|nnnnN.nnnnN|.nnNN.nnNN.|.nnN...nnN.|...........|...........`,
  roar: `...........|.rr....r...|rrrr.r..r..|rkrrr.r..r.|rrrrrw.r..r|rrrw...r..r|rrr....r..r|rrrw...r..r|rrrrrw.r..r|.rrrr.r..r.|..rr.r..r..`,
  fist: `...........|..ss.ss.ss.|.ssssssssss|.snsnnsnnsn|ssssssssssn|sssssssssnn|.ssnnnnssn.|.sssssssnn.|..ssssssn..|..rrrrrrr..|..rRRRRRr..`,
  ghost: `....mmm....|..mmmmmmm..|.mmmmmmmmm.|.mkkmmmkkm.|.mkkmmmkkm.|.mmmmmmmmm.|.mmmkkkmmm.|.mmmmmmmMM.|.mmmmmmmMM.|.mm.mmm.MM.|.m...m...M.`,
  ball: `...........|.v...ggg...|...ggggggg.|v..gWWgggg.|..ggWWggggG|v.ggggggggG|..ggggggggG|v..gggggGG.|...ggggGGG.|.v...GGG...|...........`,
  crown: `...........|y....y....y|yy..yyy..yy|yyy.yyy.yyy|yyyyyyyyyyy|yyryybyyryy|yyyyyyyyyyY|yyyyyyyyyYY|...........|yyyyyyyyyYY|...........`,
  echo: `...........|p...p......|.p...p...w.|..p...p.www|..p...p.www|..p...p.www|..p...p.www|..p...p.www|.p...p...w.|p...p......|...........`,
  burst: `.....r.....|.r...r...r.|..r.rrr.r..|...rrorr...|..rrooorr..|rrrooWoorrr|..rrooorr..|...rrorr...|..r.rrr.r..|.r...r...r.|.....r.....`,
  trophy: `..yyyyyyy..|yyyWyyyyyYy|y.yWyyyyY.y|y.yWyyyyY.y|.yyyyyyyYy.|...yyyyY...|....yyY....|.....y.....|....yyY....|...nnnnn...|..nnnnnNN..`,
  note: `....tttttt.|....tttttt.|....t....t.|....t....t.|....t....t.|....t....t.|..ttt..ttt.|.tttt.tttt.|.tttt.tttt.|..tt...tt..|...........`,
  star: `.....y.....|.....y.....|....yyy....|....yyy....|yyyyyyyyyyy|.yyyyyyyyy.|..yyyyyyy..|..yyyyyyY..|.yyyy.yyyY.|.yyy...yYY.|.y.......Y.`,
  sun: `.....o.....|.o...o...o.|..o.yyy.o..|...yyyyy...|..yyyWyyy..|ooyyWWWyyoo|..yyyWyyy..|...yyyyy...|..o.yyy.o..|.o...o...o.|.....o.....`,
  eye: `...........|...mmmmm...|.mmwwwwwmm.|mwwwMMMwwwm|mwwMMkMMwwm|mwwMkkkMwwm|mwwMMkMMwwm|mwwwMMMwwwm|.mmwwwwwmm.|...mmmmm...|...........`,
});
// one small glyph per damage type, used in menus and beside foes
const GLYPH = {
  steel: `.....cc|....ccc|...ccd.|c.ccd..|.ccd...|.hcc...|h..c...`,
  fire: `...c...|...cc..|.c.ccc.|.cccccc|ccWWccc|ccWWWcc|.ccWcc.`,
  frost: `...c...|.c.c.c.|..ccc..|cccWccc|..ccc..|.c.c.c.|...c...`,
  storm: `....ccc|...ccc.|..ccc..|.ccccc.|...cc..|..cc...|.cc....`,
};

const cache = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function shade(hex, m) { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map(s => Math.min(255, ((n >> s) & 255) * m) | 0)})`; }
function paint(rows, pal, outline, lit) {
  const h = rows.length, w = rows[0].length, c = canvas(w + 2, h + 2), g = c.getContext('2d');
  const at = (x, y) => rows[y]?.[x] && rows[y][x] !== '.';
  if (outline) {
    g.fillStyle = outline;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) {
    const col = pal[rows[y][x]] || PAL[rows[y][x]] || '#f0f';
    // light comes from the upper left
    g.fillStyle = lit && x > w * 0.64 ? shade(col, 0.76) : lit && !at(x, y - 1) && x < w * 0.6 ? shade(col, 1.18) : col;
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  return c;
}
const once = (key, make) => cache.get(key) || (cache.set(key, make()), cache.get(key));
export const creature = k => once('c' + k, () => paint(HALF[k].split('|').map(r => (r = r.replace('K', 'k')) + [...r].reverse().join('')), {}, '#150c14', true));
export const flash = k => once('f' + k, () => {
  const s = creature(k), c = canvas(s.width, s.height), g = c.getContext('2d');
  g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return c;
});
export const iced = k => once('i' + k, () => {
  const s = creature(k), c = canvas(s.width, s.height), g = c.getContext('2d');
  g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(134,208,255,.62)'; g.fillRect(0, 0, c.width, c.height); return c;
});
export const weapon = (shape, color, dark) => once('w' + shape + color, () => paint(ICON[shape].split('|'), { c: color, d: dark, h: '#a8703f', i: '#6b4229' }, '#150c14', false));
export const item = k => once('t' + k, () => paint(ITEM[k].split('|'), {}, k === 'cage' ? '' : '#150c14', false)); // see through the bars
export const glyph = (t, color, dark, outline = '') => once('g' + t + outline, () => paint(GLYPH[t].split('|'), { c: color, d: dark, h: '#a8703f' }, outline, false));
export const url = c => (c.url ||= c.toDataURL());
