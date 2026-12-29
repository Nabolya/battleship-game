var DIFF={
  easy:{rows:8,cols:8,timer:120,ships:[{n:'Battleship',l:4},{n:'Cruiser',l:3},{n:'Destroyer',l:2},{n:'Submarine',l:2}]},
  medium:{rows:10,cols:10,timer:90,ships:[{n:'Carrier',l:5},{n:'Battleship',l:4},{n:'Cruiser',l:3},{n:'Destroyer',l:2},{n:'Submarine',l:2}]},
  hard:{rows:12,cols:12,timer:60,ships:[{n:'Carrier',l:5},{n:'Battleship',l:4},{n:'Cruiser',l:3},{n:'Destroyer',l:2},{n:'Submarine',l:2},{n:'Patrol',l:1}]}
};
var COLS_HDR=['','A','B','C','D','E','F','G','H','I','J','K','L'];
var username='Admiral',diff='easy',mode='ai';
var ROWS,COLS,TIMER_MAX,SHIPS_DEF;
var p1Ships,p2Ships,p1HM,p2HM;
var currentPlacer,placingShipIdx,isHoriz;
var gameOver,playerTurn,timerVal,timerInterval;
var shots,hits,misses,startTime;
var aiMode,aiQueue,aiLastHits;
var allBadges=JSON.parse(localStorage.getItem('bs_badges')||'[]');
var gameHistory=JSON.parse(localStorage.getItem('bs_history')||'[]');

function setDiff(el,d){
  document.querySelectorAll('.diff-btn').forEach(function(b){b.classList.remove('active');});
  el.classList.add('active');diff=d;
}

function startMode(m){
  username=document.getElementById('username-input').value.trim()||'Admiral';
  mode=m;
  var cfg=DIFF[diff];
  ROWS=cfg.rows;COLS=cfg.cols;TIMER_MAX=cfg.timer;SHIPS_DEF=cfg.ships;
  currentPlacer=1;placingShipIdx=-1;isHoriz=true;
  p1Ships=[];p2Ships=[];
  p1HM=makeHM();p2HM=makeHM();
  shots=0;hits=0;misses=0;startTime=Date.now();
  aiMode='hunt';aiQueue=[];aiLastHits=[];
  showPlacement(1);
}

function makeHM(){
  var hm=[];
  for(var r=0;r<ROWS;r++){var row=[];for(var c=0;c<COLS;c++)row.push(' ');hm.push(row);}
  return hm;
}

function showPlacement(player){
  currentPlacer=player;placingShipIdx=-1;isHoriz=true;
  document.getElementById('rot-label').textContent='HORIZONTAL';
  if(player===1)p1Ships=SHIPS_DEF.map(function(s){return{name:s.n,len:s.l,cells:[],hits:0,sunk:false};});
  else p2Ships=SHIPS_DEF.map(function(s){return{name:s.n,len:s.l,cells:[],hits:0,sunk:false};});
  var who=mode==='2p'?(player===1?username:'Player 2'):'';
  document.getElementById('place-title').textContent=(who?who.toUpperCase()+' — ':'')+'PLACE YOUR FLEET';
  buildShipList();buildPlaceGrid();
  document.getElementById('ready-btn').classList.remove('enabled');
  showScreen('s-place');
}

function buildShipList(){
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var html='';
  ships.forEach(function(s,i){
    var segs='';for(var k=0;k<s.len;k++)segs+='<div class="ship-seg-mini"></div>';
    var cls='ship-item'+(s.cells.length>0?' placed':'')+(placingShipIdx===i?' selected':'');
    html+='<div class="'+cls+'" onclick="selectShip('+i+')">';
    html+='<div><div class="si-name">'+s.name+'</div><div class="si-len">'+s.len+' cells</div></div>';
    html+='<div class="ship-segs">'+segs+'</div></div>';
  });
  document.getElementById('ship-list-items').innerHTML=html;
}

function selectShip(i){
  var ships=currentPlacer===1?p1Ships:p2Ships;
  if(ships[i].cells.length>0)return;
  placingShipIdx=i;buildShipList();updatePlaceGrid();
}

function toggleRotate(){
  isHoriz=!isHoriz;
  document.getElementById('rot-label').textContent=isHoriz?'HORIZONTAL':'VERTICAL';
}

function buildPlaceGrid(){
  var grid=document.getElementById('place-grid');
  var cw=Math.min(34,Math.floor((window.innerWidth-180)/(COLS+1)));
  if(cw<20)cw=20;
  var cs=cw+'px';
  grid.style.gridTemplateColumns='repeat('+(COLS+1)+','+cs+')';
  grid.style.gridTemplateRows='repeat('+(ROWS+1)+','+cs+')';
  grid.innerHTML='';
  for(var c=0;c<=COLS;c++){
    var d=document.createElement('div');d.className='gcell hdr';
    d.textContent=c===0?'':COLS_HDR[c];grid.appendChild(d);
  }
  for(var r=0;r<ROWS;r++){
    for(var c=0;c<=COLS;c++){
      var d=document.createElement('div');
      if(c===0){d.className='gcell hdr';d.textContent=r+1;}
      else{
        d.className='gcell';d.id='pg-'+r+'-'+(c-1);
        d.dataset.r=r;d.dataset.c=c-1;
        d.addEventListener('touchstart',function(e){e.preventDefault();hoverPlace(+this.dataset.r,+this.dataset.c);},{passive:false});
        d.addEventListener('mouseenter',function(){hoverPlace(+this.dataset.r,+this.dataset.c);});
        d.addEventListener('mouseleave',function(){updatePlaceGrid();});
        d.addEventListener('click',function(){doPlace(+this.dataset.r,+this.dataset.c);});
      }
      grid.appendChild(d);
    }
  }
  updatePlaceGrid();
}

function getOccupied(){
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var g=[];for(var r=0;r<ROWS;r++){var row=[];for(var c=0;c<COLS;c++)row.push(0);g.push(row);}
  ships.forEach(function(s){s.cells.forEach(function(cell){g[cell[0]][cell[1]]=1;});});
  return g;
}

function updatePlaceGrid(){
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var g=getOccupied();
  for(var r=0;r<ROWS;r++){
    for(var c=0;c<COLS;c++){
      var d=document.getElementById('pg-'+r+'-'+c);if(!d)continue;
      d.className='gcell'+(g[r][c]?' ship-cell':'');d.textContent='';
    }
  }
}

function hoverPlace(r,c){
  if(placingShipIdx<0)return;
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var ship=ships[placingShipIdx];if(ship.cells.length>0)return;
  updatePlaceGrid();
  var cells=getShipCells(r,c,ship.len,isHoriz);
  var g=getOccupied();
  var ok=cells.length===ship.len&&cells.every(function(cell){return cell[0]>=0&&cell[0]<ROWS&&cell[1]>=0&&cell[1]<COLS&&!g[cell[0]][cell[1]];});
  cells.forEach(function(cell){
    if(cell[0]<0||cell[0]>=ROWS||cell[1]<0||cell[1]>=COLS)return;
    var d=document.getElementById('pg-'+cell[0]+'-'+cell[1]);
    if(d)d.className='gcell '+(ok?'preview-ok':'preview-bad');
  });
}

function getShipCells(r,c,len,horiz){
  var cells=[];for(var i=0;i<len;i++)cells.push(horiz?[r,c+i]:[r+i,c]);return cells;
}

function doPlace(r,c){
  if(placingShipIdx<0)return;
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var ship=ships[placingShipIdx];if(ship.cells.length>0)return;
  var cells=getShipCells(r,c,ship.len,isHoriz);
  var g=getOccupied();
  if(!cells.every(function(cell){return cell[0]>=0&&cell[0]<ROWS&&cell[1]>=0&&cell[1]<COLS&&!g[cell[0]][cell[1]];}))return;
  ship.cells=cells;placingShipIdx=-1;
  buildShipList();updatePlaceGrid();
  var next=ships.findIndex(function(s){return s.cells.length===0;});
  if(next>=0){placingShipIdx=next;buildShipList();}
  if(ships.every(function(s){return s.cells.length>0;}))document.getElementById('ready-btn').classList.add('enabled');
}

function autoPlace(){
  var ships=currentPlacer===1?p1Ships:p2Ships;
  var placed=randomFleet();
  placed.forEach(function(p,i){ships[i].cells=p.cells;});
  placingShipIdx=-1;buildShipList();updatePlaceGrid();
  document.getElementById('ready-btn').classList.add('enabled');
}

function randomFleet(){
  var grid=[];for(var r=0;r<ROWS;r++){var row=[];for(var c=0;c<COLS;c++)row.push(0);grid.push(row);}
  return SHIPS_DEF.map(function(s){
    var placed=false,cells,tries=0;
    while(!placed&&tries<1000){
      tries++;
      var h=Math.random()<0.5;
      var r=Math.floor(Math.random()*(h?ROWS:ROWS-s.l+1));
      var c=Math.floor(Math.random()*(h?COLS-s.l+1:COLS));
      cells=[];var ok=true;
      for(var i=0;i<s.l;i++){
        var nr=h?r:r+i,nc=h?c+i:c;
        if(grid[nr][nc]){ok=false;break;}
        cells.push([nr,nc]);
      }
      if(ok){cells.forEach(function(cell){grid[cell[0]][cell[1]]=1;});placed=true;}
    }
    return{name:s.n,len:s.l,cells:cells,hits:0,sunk:false};
  });
}

function finishPlacement(){
  if(mode==='2p'&&currentPlacer===1){
    document.getElementById('splash-title').textContent='PLAYER 2 — PLACE YOUR FLEET';
    document.getElementById('splash-sub').textContent='Hand the device to Player 2';
    document.getElementById('turn-splash').classList.add('show');
    document.getElementById('turn-splash').querySelector('button').onclick=function(){
      document.getElementById('turn-splash').classList.remove('show');
      showPlacement(2);
    };
    return;
  }
  if(mode==='ai')p2Ships=randomFleet();
  startBattle();
}

function startBattle(){
  gameOver=false;playerTurn=true;
  buildGameBoards();startTimer();
  var p2n=mode==='ai'?'AI':'Player 2';
  setStatus(username+"'s turn — fire at "+p2n+"'s waters!");
  showScreen('s-game');
}

function calcCellSize(){
  var w=Math.min(window.innerWidth-24,520);
  return Math.max(18,Math.floor((w/2-12)/(COLS+1)));
}

function buildGameBoards(){
  var wrap=document.getElementById('boards-wrap');wrap.innerHTML='';
  var cs=calcCellSize()+'px';
  var p2n=mode==='ai'?'AI':'Player 2';
  wrap.appendChild(makeBoardContainer(p2n+"'s Waters",'enemy-board',cs));
  wrap.appendChild(makeBoardContainer(username+"'s Fleet",'player-board',cs));
  renderEnemyBoard();renderPlayerBoard();
  buildStatsRow();
}

function makeBoardContainer(label,id,cs){
  var div=document.createElement('div');div.className='board-container';
  var lbl=document.createElement('div');lbl.className='board-lbl';lbl.textContent=label;
  var g=document.createElement('div');g.className='grid';g.id=id;
  g.style.gridTemplateColumns='repeat('+(COLS+1)+','+cs+')';
  g.style.gridTemplateRows='repeat('+(ROWS+1)+','+cs+')';
  div.appendChild(lbl);div.appendChild(g);return div;
}

function renderGrid(id,ships,hm,clickFn,showShips){
  var bd=document.getElementById(id);if(!bd)return;
  bd.innerHTML='';
  var g=[];for(var r=0;r<ROWS;r++){var row=[];for(var c=0;c<COLS;c++)row.push(null);g.push(row);}
  ships.forEach(function(s){s.cells.forEach(function(cell){g[cell[0]][cell[1]]=s;});});
  for(var c=0;c<=COLS;c++){var d=document.createElement('div');d.className='gcell hdr';d.textContent=c===0?'':COLS_HDR[c];bd.appendChild(d);}
  for(var r=0;r<ROWS;r++){
    for(var c=0;c<=COLS;c++){
      var d=document.createElement('div');
      if(c===0){d.className='gcell hdr';d.textContent=r+1;bd.appendChild(d);continue;}
      var cc=c-1,v=hm[r][cc],ship=g[r][cc],cl='gcell',tx='';
      if(v==='X'){cl='gcell '+(ship&&ship.sunk?'sunk-cell':'hit');tx='✕';}
      else if(v==='O'){cl='gcell '+(clickFn?'miss':'ai-miss');tx='·';}
      else if(showShips&&ship){cl='gcell ship-cell';}
      else if(!clickFn&&ship){cl='gcell ship-cell';}
      else if(clickFn&&!gameOver&&playerTurn){
        cl='gcell clickable';
        (function(rr,cc2){
          d.addEventListener('click',function(){clickFn(rr,cc2);});
          d.addEventListener('touchend',function(e){e.preventDefault();clickFn(rr,cc2);},{passive:false});
        })(r,cc);
      }
      d.className=cl;d.textContent=tx;bd.appendChild(d);
    }
  }
}

function renderEnemyBoard(reveal){renderGrid('enemy-board',p2Ships,p2HM,playerShoot,reveal);}
function renderPlayerBoard(){renderGrid('player-board',p1Ships,p1HM,null,false);}

function buildStatsRow(){
  var html='<div class="stat-box"><div class="sv" id="sv-shots">0</div><div class="sl">Shots</div></div>';
  html+='<div class="stat-box"><div class="sv" id="sv-hits">0</div><div class="sl">Hits</div></div>';
  html+='<div class="stat-box"><div class="sv" id="sv-acc">0%</div><div class="sl">Accuracy</div></div>';
  html+='<div class="stat-box"><div class="sv" id="sv-enemy">'+p2Ships.length+'</div><div class="sl">Enemy Ships</div></div>';
  html+='<div class="stat-box"><div class="sv" id="sv-yours">'+p1Ships.length+'</div><div class="sl">Your Ships</div></div>';
  document.getElementById('stats-row').innerHTML=html;
}

function updateStats(){
  var e=document.getElementById('sv-shots');if(e)e.textContent=shots;
  e=document.getElementById('sv-hits');if(e)e.textContent=hits;
  e=document.getElementById('sv-acc');if(e)e.textContent=shots>0?Math.round(hits/shots*100)+'%':'0%';
  e=document.getElementById('sv-enemy');if(e)e.textContent=countAlive(p2Ships);
  e=document.getElementById('sv-yours');if(e)e.textContent=countAlive(p1Ships);
}

function startTimer(){
  timerVal=TIMER_MAX;updateTimerDisplay();clearInterval(timerInterval);
  timerInterval=setInterval(function(){
    if(gameOver){clearInterval(timerInterval);return;}
    timerVal--;updateTimerDisplay();
    if(timerVal<=0){clearInterval(timerInterval);timerTimeout();}
  },1000);
}

function resetTimer(){
  clearInterval(timerInterval);timerVal=TIMER_MAX;updateTimerDisplay();
  timerInterval=setInterval(function(){
    if(gameOver){clearInterval(timerInterval);return;}
    timerVal--;updateTimerDisplay();
    if(timerVal<=0){clearInterval(timerInterval);timerTimeout();}
  },1000);
}

function updateTimerDisplay(){
  var el=document.getElementById('timer-box');if(!el)return;
  el.textContent=timerVal+'s';
  el.className='timer-box'+(timerVal<=10?' warn':'');
}

function timerTimeout(){
  if(gameOver)return;
  if(mode==='ai'){endGame(false,'Time ran out! The enemy escaped.');}
  else{
    if(playerTurn){
      setStatus('Time up! '+username+" loses their turn.");
      playerTurn=false;
      setTimeout(function(){show2PTurnSplash('P2');},400);
    }else{
      setStatus('Time up! Player 2 loses their turn.');
      playerTurn=true;resetTimer();
      buildGameBoards();
      setStatus(username+"'s turn.");
    }
  }
}

function playerShoot(r,c){
  if(gameOver||!playerTurn)return;
  if(p2HM[r][c]!==' ')return;
  clearInterval(timerInterval);shots++;
  var ship=findShip(p2Ships,r,c);var msg='';
  if(ship){
    p2HM[r][c]='X';ship.hits++;hits++;
    if(ship.hits===ship.len){
      ship.sunk=true;
      if(countAlive(p2Ships)===0){renderEnemyBoard(false);updateStats();endGame(true,'');return;}
      msg='You sunk '+(mode==='ai'?'the AI':'Player 2')+"'s "+ship.name+'! ';
    }else{msg='HIT on '+ship.name+'! ';}
  }else{p2HM[r][c]='O';misses++;msg='Miss. ';}
  renderEnemyBoard();updateStats();playerTurn=false;
  if(mode==='ai'){
    setStatus(msg+'AI is targeting...');
    setTimeout(function(){aiTurn(msg);},800);
  }else{
    setStatus(msg);
    setTimeout(function(){show2PTurnSplash('P2',msg);},400);
  }
}

function show2PTurnSplash(who,prevMsg){
  if(who==='P2'){
    document.getElementById('splash-title').textContent=username+' fired! Player 2\'s turn';
    document.getElementById('splash-sub').textContent='Hand the device to Player 2';
  }else{
    document.getElementById('splash-title').textContent='Player 2 fired! '+username+'\'s turn';
    document.getElementById('splash-sub').textContent='Hand the device back to '+username;
  }
  document.getElementById('turn-splash').classList.add('show');
  document.getElementById('turn-splash').querySelector('button').onclick=function(){
    document.getElementById('turn-splash').classList.remove('show');
    if(who==='P2'){startP2Turn();}
    else{playerTurn=true;buildGameBoards();resetTimer();setStatus(username+"'s turn.");}
  };
}

function startP2Turn(){
  var wrap=document.getElementById('boards-wrap');wrap.innerHTML='';
  var cs=calcCellSize()+'px';
  wrap.appendChild(makeBoardContainer(username+"'s Waters — tap to fire",'p1-atk',cs));
  wrap.appendChild(makeBoardContainer("Player 2's Fleet",'p2-def',cs));
  renderGrid('p1-atk',p1Ships,p1HM,p2Shoot,false);
  renderGrid('p2-def',p2Ships,p2HM,null,false);
  resetTimer();setStatus("Player 2 — fire at "+username+"'s waters!");
}

function p2Shoot(r,c){
  if(gameOver)return;
  if(p1HM[r][c]!==' ')return;
  clearInterval(timerInterval);
  var ship=findShip(p1Ships,r,c);var msg='';
  if(ship){
    p1HM[r][c]='X';ship.hits++;
    if(ship.hits===ship.len){
      ship.sunk=true;
      if(countAlive(p1Ships)===0){endGame(false,'Player 2 wins! Your fleet is destroyed!');return;}
      msg='Player 2 sunk your '+ship.name+'! ';
    }else{msg='Player 2 hit your '+ship.name+'! ';}
  }else{p1HM[r][c]='O';msg='Player 2 missed. ';}
  renderGrid('p1-atk',p1Ships,p1HM,null,false);
  updateStats();setStatus(msg);
  setTimeout(function(){show2PTurnSplash('P1',msg);},400);
}

function aiTurn(prevMsg){
  if(gameOver)return;
  var r,c,found=false;
  while(aiQueue.length>0){var n=aiQueue.shift();if(p1HM[n[0]][n[1]]===' '){r=n[0];c=n[1];found=true;break;}}
  if(!found){var tries=0;do{r=Math.floor(Math.random()*ROWS);c=Math.floor(Math.random()*COLS);tries++;}while(p1HM[r][c]!==' '&&tries<300);}
  var ship=findShip(p1Ships,r,c);var msg='';
  if(ship){
    p1HM[r][c]='X';ship.hits++;aiLastHits.push([r,c]);
    if(ship.hits===ship.len){
      ship.sunk=true;aiQueue=[];aiLastHits=[];aiMode='hunt';
      if(countAlive(p1Ships)===0){renderPlayerBoard();updateStats();endGame(false,'The AI destroyed your fleet!');return;}
      msg='AI sunk your '+ship.name+'! ';
    }else{aiMode='target';addAdj(r,c);msg='AI hit your '+ship.name+'! ';}
  }else{
    p1HM[r][c]='O';
    if(aiMode==='target'&&aiQueue.length===0&&aiLastHits.length>0)addAdj(aiLastHits[0][0],aiLastHits[0][1]);
    msg='AI missed. ';
  }
  playerTurn=true;renderPlayerBoard();updateStats();resetTimer();
  setStatus(prevMsg+msg+username+"'s turn.");
}

function addAdj(r,c){
  if(aiLastHits.length>=2){
    var dr=aiLastHits[aiLastHits.length-1][0]-aiLastHits[0][0];
    var dc=aiLastHits[aiLastHits.length-1][1]-aiLastHits[0][1];
    if(dr)dr=dr/Math.abs(dr);if(dc)dc=dc/Math.abs(dc);
    var nr1=aiLastHits[aiLastHits.length-1][0]+dr,nc1=aiLastHits[aiLastHits.length-1][1]+dc;
    var nr2=aiLastHits[0][0]-dr,nc2=aiLastHits[0][1]-dc;
    if(inB(nr1,nc1)&&p1HM[nr1][nc1]===' ')aiQueue.unshift([nr1,nc1]);
    if(inB(nr2,nc2)&&p1HM[nr2][nc2]===' ')aiQueue.push([nr2,nc2]);
    return;
  }
  [[0,1],[0,-1],[1,0],[-1,0]].forEach(function(d){
    var nr=r+d[0],nc=c+d[1];
    if(inB(nr,nc)&&p1HM[nr][nc]===' ')aiQueue.push([nr,nc]);
  });
}

function inB(r,c){return r>=0&&r<ROWS&&c>=0&&c<COLS;}
function findShip(ships,r,c){
  for(var i=0;i<ships.length;i++){
    if(ships[i].sunk)continue;
    for(var j=0;j<ships[i].cells.length;j++){if(ships[i].cells[j][0]===r&&ships[i].cells[j][1]===c)return ships[i];}
  }return null;
}
function countAlive(ships){return ships.filter(function(s){return!s.sunk;}).length;}

function endGame(won,msg){
  gameOver=true;clearInterval(timerInterval);
  var elapsed=Math.round((Date.now()-startTime)/1000);
  var accuracy=shots>0?Math.round(hits/shots*100):0;
  var earnedBadges=[];
  gameHistory.push({won:won,shots:shots,accuracy:accuracy,mode:mode,diff:diff,date:Date.now()});
  localStorage.setItem('bs_history',JSON.stringify(gameHistory));
  var wins=gameHistory.filter(function(g){return g.won;}).length;
  var streak=0;for(var i=gameHistory.length-1;i>=0;i--){if(gameHistory[i].won)streak++;else break;}
  function tryBadge(cond,id,icon,name,tier){if(cond&&!hasBadge(id)){earnedBadges.push({id:id,icon:icon,name:name,tier:tier});}}
  tryBadge(won&&wins===1,'first_win','⚓','First Victory','common');
  tryBadge(won&&wins>=10,'10_wins','🏅','Veteran','common');
  tryBadge(won&&wins>=50,'50_wins','🎖','Elite Admiral','rare');
  tryBadge(won&&streak>=3,'3_streak','🔥','On Fire','rare');
  tryBadge(won&&streak>=5,'5_streak','💥','Unstoppable','epic');
  tryBadge(won&&misses===0,'no_miss','🎯','Perfect Shot','epic');
  tryBadge(won&&diff==='hard','hard_win','💀','Fearless','rare');
  tryBadge(won&&elapsed<60,'speed','⚡','Lightning','rare');
  tryBadge(won&&mode==='2p','pvp_win','⚔','Gladiator','common');
  earnedBadges.forEach(function(b){if(!hasBadge(b.id))allBadges.push(b);});
  localStorage.setItem('bs_badges',JSON.stringify(allBadges));
  document.getElementById('end-title').textContent=won?'VICTORY!':'DEFEAT';
  document.getElementById('end-title').className='end-title '+(won?'win':'lose');
  document.getElementById('end-sub').textContent=won?'You sank the entire enemy fleet!':(msg||'Better luck next time, Admiral.');
  var bhtml=earnedBadges.length>0?'<div style="font-size:9px;color:var(--text2);letter-spacing:2px;text-align:center;width:100%;margin-bottom:8px">BADGES EARNED</div>':'';
  earnedBadges.forEach(function(b){bhtml+=badgeHTML(b);});
  document.getElementById('badges-earned').innerHTML=bhtml;
  document.getElementById('end-stats').innerHTML=
    '<div class="end-stat-row"><span>Shots fired</span><span>'+shots+'</span></div>'+
    '<div class="end-stat-row"><span>Hits</span><span>'+hits+'</span></div>'+
    '<div class="end-stat-row"><span>Accuracy</span><span>'+accuracy+'%</span></div>'+
    '<div class="end-stat-row"><span>Time elapsed</span><span>'+elapsed+'s</span></div>'+
    '<div class="end-stat-row"><span>Difficulty</span><span>'+diff.toUpperCase()+'</span></div>'+
    '<div class="end-stat-row"><span>Total wins</span><span>'+wins+'</span></div>';
  showScreen('s-end');
}

function hasBadge(id){return allBadges.some(function(b){return b.id===id;});}
function badgeHTML(b){return '<div class="badge '+b.tier+'"><div class="b-icon">'+b.icon+'</div><div class="b-name">'+b.name+'</div><div class="b-tier">'+b.tier.toUpperCase()+'</div></div>';}

function renderAllBadges(){
  var el=document.getElementById('all-badges');if(!el)return;
  if(allBadges.length===0){el.innerHTML='';return;}
  var html='<div style="font-size:9px;color:var(--text2);letter-spacing:2px;text-align:center;margin-bottom:8px;margin-top:16px">YOUR BADGES</div><div class="badges-wall">';
  allBadges.forEach(function(b){html+=badgeHTML(b);});
  html+='</div>';el.innerHTML=html;
}

function hideSplash(){document.getElementById('turn-splash').classList.remove('show');}
function setStatus(t){var el=document.getElementById('g-status');if(el)el.textContent=t;}
function showScreen(id){document.querySelectorAll('.screen').forEach(function(s){s.classList.remove('active');});document.getElementById(id).classList.add('active');}
function goHome(){clearInterval(timerInterval);showScreen('s-welcome');renderAllBadges();}
function playAgain(){clearInterval(timerInterval);startMode(mode);}

renderAllBadges();
