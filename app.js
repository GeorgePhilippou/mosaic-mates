(() => {
  'use strict';
  const SIZE=8, COUNTDOWN_MS=4200, GO_MS=700, COLORS=['#ff7f72','#ffc866','#72d8f2','#b784f7','#69e3bd'], CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const SHAPES=[[[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[1,0],[1,1]],[[0,0],[1,0],[1,1]],[[0,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[2,1]],[[0,1],[1,1],[2,0],[2,1]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]],[[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]],[[0,0],[0,1],[0,2],[1,1]],[[0,1],[1,0],[1,1],[1,2]],[[0,0],[0,1],[0,2],[1,0],[2,0]],[[0,0],[1,0],[2,0],[2,1],[2,2]],[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]]], RESCUE_COLOR='#69e3bd';
  const $=s=>document.querySelector(s);
  const els={home:$('#home'),game:$('#game'),board:$('#board'),opponentBoard:$('#opponentBoard'),boardsStage:$('#boardsStage'),opponentPanel:$('#opponentPanel'),yourCaption:$('#yourCaption'),opponentScore:$('#opponentScore'),yourScore:$('#yourScore'),tray:$('#tray'),hint:$('#hint'),score:$('#score'),combo:$('#combo'),middleLabel:$('#middleLabel'),best:$('#best'),modeLabel:$('#modeLabel'),turnLabel:$('#turnLabel'),playerStrip:$('#playerStrip'),playerOne:$('#playerOne'),playerTwo:$('#playerTwo'),toast:$('#toast'),modal:$('#modal'),deselect:$('#deselect'),onlineModal:$('#onlineModal'),onlineError:$('#onlineError'),onlineStart:$('#onlineStart'),continueGame:$('#continueGame'),continueDetail:$('#continueDetail'),roomCodeField:$('#roomCodeField'),roomCodeInput:$('#roomCodeInput'),roomStatus:$('#roomStatus'),roomStatusText:$('#roomStatusText'),roomCodeDisplay:$('#roomCodeDisplay'),matchTypeField:$('#matchTypeField'),countdownOverlay:$('#countdownOverlay'),countdownMode:$('#countdownMode'),countdownValue:$('#countdownValue')};
  let state,onlineAction='create',onlineMatchType='timed',firebasePromise=null,onlineSession=null,dragState=null,toastTimer=0;
  const blankBoard=()=>Array.from({length:SIZE},()=>Array(SIZE).fill(0));
  const bestKey=()=>`mosaic-mates-best-${state?.mode||'solo'}`;
  function seeded(seed){let x=seed|0;return()=>{x=(x*1664525+1013904223)|0;return(x>>>0)/4294967296;};}
  function makeTray(seed=null,trayNumber=0){const rand=seed===null?Math.random:seeded(seed+trayNumber*7919);return[0,1,2].map(i=>({id:`${trayNumber}-${i}`,shape:SHAPES[Math.floor(rand()*SHAPES.length)],color:COLORS[Math.floor(rand()*COLORS.length)],used:false}));}
  function makeRescueTray(){return[0,1,2].map(i=>({id:`rescue-${i}`,shape:[[0,0]],color:RESCUE_COLOR,used:false}));}
  function newOnlineState(seed=Math.floor(Math.random()*2147483647)){return{mode:'online',boards:[blankBoard(),blankBoard()],trayNumbers:[0,0],trays:[makeTray(seed,0),makeTray(seed,0)],playerScores:[0,0],combos:[0,0],clearsSinceMiss:[0,0],rescueUsed:[false,false],rescueMoves:[0,0],over:[false,false],seed,selected:null};}
  function newState(mode,seed=Math.floor(Math.random()*2147483647)){if(mode==='online')return newOnlineState(seed);return{mode,board:blankBoard(),trayNumber:0,tray:makeTray(null,0),selected:null,score:0,combo:0,clearsSinceMiss:0,rescueUsed:false,rescueMoves:0,turn:0,playerScores:[0,0],seed,over:false};}
  function normalizeState(raw){if(raw?.mode==='online'&&raw?.boards){const base=newOnlineState(raw.seed||1),s={...base,...raw};s.boards=[0,1].map(p=>Array.from({length:SIZE},(_,r)=>Array.from({length:SIZE},(_,c)=>raw?.boards?.[p]?.[r]?.[c]||0)));s.trays=[0,1].map(p=>(raw?.trays?.[p]||base.trays[p]).map(piece=>({...piece,used:Boolean(piece.used)})));s.trayNumbers=[Number(raw?.trayNumbers?.[0]||0),Number(raw?.trayNumbers?.[1]||0)];s.playerScores=[Number(raw?.playerScores?.[0]||0),Number(raw?.playerScores?.[1]||0)];s.combos=[Number(raw?.combos?.[0]||0),Number(raw?.combos?.[1]||0)];s.clearsSinceMiss=[Number(raw?.clearsSinceMiss?.[0]||0),Number(raw?.clearsSinceMiss?.[1]||0)];s.rescueUsed=[Boolean(raw?.rescueUsed?.[0]),Boolean(raw?.rescueUsed?.[1])];s.rescueMoves=[Number(raw?.rescueMoves?.[0]||0),Number(raw?.rescueMoves?.[1]||0)];s.over=[Boolean(raw?.over?.[0]),Boolean(raw?.over?.[1])];s.selected=null;return s;}const base=newState(raw?.mode||'solo',raw?.seed||1),s={...base,...raw};s.board=Array.from({length:SIZE},(_,r)=>Array.from({length:SIZE},(_,c)=>raw?.board?.[r]?.[c]||0));s.tray=(raw?.tray||base.tray).map(p=>({...p,used:Boolean(p.used)}));s.playerScores=[Number(raw?.playerScores?.[0]||0),Number(raw?.playerScores?.[1]||0)];s.rescueUsed=Boolean(raw?.rescueUsed);s.rescueMoves=Number(raw?.rescueMoves||0);s.selected=null;return s;}
  function playerIndex(){return onlineSession?.playerIndex||0;} function activeBoard(s=state){return s.mode==='online'?s.boards[playerIndex()]:s.board;} function activeTray(s=state){return s.mode==='online'?s.trays[playerIndex()]:s.tray;}
  function start(mode,initial=null){finishDrag();state=initial||newState(mode);els.home.classList.remove('active');els.game.classList.add('active');els.modal.classList.remove('open');els.onlineModal.classList.remove('open');els.countdownOverlay.classList.remove('show');const names={solo:['Solo Mosaic','Your move'],coop:['Shared Mosaic','George’s turn'],race:['Score Race','George’s turn'],online:['Online Match','Waiting for player two']};els.modeLabel.textContent=names[mode][0];els.turnLabel.textContent=names[mode][1];els.playerStrip.classList.toggle('hidden',mode==='solo'||mode==='online');$('.versus').textContent=mode==='coop'?'together':'versus';els.roomStatus.classList.toggle('hidden',mode!=='online');els.boardsStage.classList.toggle('online',mode==='online');els.opponentPanel.classList.toggle('hidden',mode!=='online');els.yourCaption.classList.toggle('hidden',mode!=='online');els.middleLabel.textContent=mode==='online'?'Time':'Glow';render();}
  function pieceBounds(piece){return{rows:Math.max(...piece.shape.map(p=>p[0]))+1,cols:Math.max(...piece.shape.map(p=>p[1]))+1};}
  // --- Aiming -------------------------------------------------------------
  // Everything that places a shape works with its anchor (top-left cell).
  // SNAP_REACH: how far, in cells, a shape is pulled to the nearest free fit.
  // OFF_BOARD: how far past the edge a shape can be and still count as aimed.
  const SNAP_REACH=.85, OFF_BOARD=1.1, STICKY=.12;
  function boardMetrics(){
    const cells=els.board.children,first=cells[0],last=cells[SIZE*SIZE-1],rect=els.board.getBoundingClientRect(),gap=parseFloat(getComputedStyle(els.board).columnGap)||0;
    // Offsets ignore the preview scaling, so the grid never appears to move while aiming.
    // They are whole pixels, so the pitch is averaged across the board.
    const pitchX=(last.offsetLeft-first.offsetLeft)/(SIZE-1),pitchY=(last.offsetTop-first.offsetTop)/(SIZE-1);
    return{x:rect.left+first.offsetLeft-els.board.offsetLeft,y:rect.top+first.offsetTop-els.board.offsetTop,cell:pitchX-gap,pitchX,pitchY};
  }
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  // Where a shape drawn with its centre at (x, y) should land, or null when it is off the board.
  function targetFromPoint(piece,x,y,m,current=null){
    const {rows,cols}=pieceBounds(piece),gap=m.pitchX-m.cell,maxRow=SIZE-rows,maxCol=SIZE-cols;
    const rawCol=(x-(cols*m.pitchX-gap)/2-m.x)/m.pitchX,rawRow=(y-(rows*m.pitchY-gap)/2-m.y)/m.pitchY;
    if(rawCol<-OFF_BOARD||rawRow<-OFF_BOARD||rawCol>maxCol+OFF_BOARD||rawRow>maxRow+OFF_BOARD)return null;
    const col=clamp(rawCol,0,maxCol),row=clamp(rawRow,0,maxRow),view={board:activeBoard()};let best=null;
    for(let r=Math.floor(row);r<=Math.ceil(row);r++)for(let c=Math.floor(col);c<=Math.ceil(col);c++){
      if(!canPlace(view,piece,r,c))continue;
      const distance=Math.hypot(r-row,c-col),cost=distance-(current?.valid&&current.row===r&&current.col===c?STICKY:0);
      if(distance<=SNAP_REACH&&(!best||cost<best.cost))best={row:r,col:c,valid:true,cost};
    }
    return best||{row:Math.round(row),col:Math.round(col),valid:false};
  }
  // Where a shape should land when a cell is tapped: always covers that cell if it can.
  function targetFromCell(piece,tapRow,tapCol){
    const {rows,cols}=pieceBounds(piece),row=tapRow-(rows-1)/2,col=tapCol-(cols-1)/2,view={board:activeBoard()};let best=null;
    piece.shape.forEach(([r,c])=>{const a={row:tapRow-r,col:tapCol-c,valid:true};a.cost=Math.hypot(a.row-row,a.col-col);if(canPlace(view,piece,a.row,a.col)&&(!best||a.cost<best.cost))best=a;});
    return best||{row:clamp(Math.floor(row),0,SIZE-rows),col:clamp(Math.floor(col),0,SIZE-cols),valid:false};
  }
  function canPlace(s,piece,row,col){return piece.shape.every(([r,c])=>row+r<SIZE&&col+c<SIZE&&row+r>=0&&col+c>=0&&!s.board[row+r][col+c]);}
  function anyMove(s){return s.tray.some(p=>!p.used&&Array.from({length:SIZE},(_,r)=>r).some(r=>Array.from({length:SIZE},(_,c)=>c).some(c=>canPlace(s,p,r,c))));}
  function clearLines(s){const rows=[],cols=[];for(let r=0;r<SIZE;r++)if(s.board[r].every(Boolean))rows.push(r);for(let c=0;c<SIZE;c++)if(s.board.every(row=>row[c]))cols.push(c);rows.forEach(r=>s.board[r].fill(0));cols.forEach(c=>s.board.forEach(row=>row[c]=0));return rows.length+cols.length;}
  function startRescue(s){if(s.rescueUsed)return false;const previousTray=s.tray;s.tray=makeRescueTray();if(!anyMove(s)){s.tray=previousTray;return false;}s.rescueUsed=true;s.rescueMoves=3;return true;}
  function checkForMoves(s){if(anyMove(s))return false;if(startRescue(s))return 'rescue';return 'over';}
  function startOnlineRescue(s,p){if(s.rescueUsed[p])return false;const previousTray=s.trays[p],view={board:s.boards[p]};s.trays[p]=makeRescueTray();if(!anyMove({board:view.board,tray:s.trays[p]})){s.trays[p]=previousTray;return false;}s.rescueUsed[p]=true;s.rescueMoves[p]=3;return true;}
  function checkOnlineMoves(s,p){if(anyMove({board:s.boards[p],tray:s.trays[p]}))return false;if(startOnlineRescue(s,p))return 'rescue';return 'over';}
  function applyMove(s,pieceIndex,row,col){const piece=s.tray[pieceIndex];if(!piece||piece.used||!canPlace(s,piece,row,col))return null;piece.shape.forEach(([r,c])=>s.board[row+r][col+c]=piece.color);piece.used=true;s.score+=piece.shape.length;s.playerScores[s.turn]+=piece.shape.length;const cleared=clearLines(s);if(cleared){s.combo+=1;s.clearsSinceMiss=0;const bonus=cleared*12*s.combo;s.score+=bonus;s.playerScores[s.turn]+=bonus;}else{s.clearsSinceMiss+=1;if(s.clearsSinceMiss>=3)s.combo=0;}s.turn=1-s.turn;if(s.rescueMoves>0)s.rescueMoves-=1;if(s.tray.every(p=>p.used)){s.trayNumber+=1;s.tray=makeTray(null,s.trayNumber);}const moveStatus=checkForMoves(s);s.over=moveStatus==='over';return{cleared,rescue:moveStatus==='rescue'};}
  function applyOnlineMove(s,p,pieceIndex,row,col){const board=s.boards[p],tray=s.trays[p],piece=tray[pieceIndex],view={board};if(!piece||piece.used||s.over[p]||!canPlace(view,piece,row,col))return null;piece.shape.forEach(([r,c])=>board[row+r][col+c]=piece.color);piece.used=true;s.playerScores[p]+=piece.shape.length;const cleared=clearLines(view);if(cleared){s.combos[p]+=1;s.clearsSinceMiss[p]=0;s.playerScores[p]+=cleared*12*s.combos[p];}else{s.clearsSinceMiss[p]+=1;if(s.clearsSinceMiss[p]>=3)s.combos[p]=0;}if(s.rescueMoves[p]>0)s.rescueMoves[p]-=1;if(tray.every(item=>item.used)){s.trayNumbers[p]+=1;s.trays[p]=makeTray(s.seed,s.trayNumbers[p]);}const moveStatus=checkOnlineMoves(s,p);s.over[p]=moveStatus==='over';return{cleared,rescue:moveStatus==='rescue'};}
  async function place(row,col){
    const index=state.selected,piece=activeTray()[index],board=activeBoard();if(!piece||piece.used)return;
    if(state.mode==='online'&&(onlineSession?.status!=='playing'||Date.now()<onlineStartAt()||onlineSession.remainingMs<=0)){state.selected=null;render();showToast(onlineSession?.status==='waiting'?'Waiting for player two…':Date.now()<onlineStartAt()?'Get ready…':'Match finished');return;}
    if(!canPlace({board},piece,row,col)){flashInvalid(piece,row,col);return;}
    // Work out what will glow before the move wipes the finished lines.
    const lines=previewLines(board,piece,row,col),before=board.map(line=>[...line]);state.selected=null;
    if(state.mode==='online'){
      const p=playerIndex(),expected=normalizeState(serializable(state)),result=applyOnlineMove(expected,p,index,row,col),gain=expected.playerScores[p]-state.playerScores[p],{databaseApi}=onlineSession.firebase;
      const sent=databaseApi.runTransaction(databaseApi.child(onlineSession.roomRef,'state'),current=>{if(!current)return current;const next=normalizeState(current);return applyOnlineMove(next,p,index,row,col)?serializable(next):undefined;});
      if(result)celebrate(piece,row,col,lines,before,result,gain);
      try{await sent;}catch{showToast('Connection problem — try again');if(state&&!dragState)render();}
      return;
    }
    const scoreBefore=state.score,result=applyMove(state,index,row,col);saveBest();saveGame();render();celebrate(piece,row,col,lines,before,result,state.score-scoreBefore);if(state.over)endGame();
  }
  const calmMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function celebrate(piece,row,col,lines,before,result,gain){
    if(result.rescue)showToast('Rescue! Three tiny blocks');else if(result.cleared)showToast(`${result.cleared>1?`${result.cleared} lines glow`:'Line glow'}  +${gain}`);
    if(calmMotion.matches||!els.board.animate)return;
    const own=new Set(piece.shape.map(([r,c])=>`${row+r},${col+c}`)),{rows,cols}=pieceBounds(piece),midRow=row+(rows-1)/2,midCol=col+(cols-1)/2;
    for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++){
      const cell=cellAt(r,c);
      if(lines.rows.includes(r)||lines.cols.includes(c)){
        // The board is already empty here, so the farewell is drawn on a layer above it.
        const spark=document.createElement('i');spark.className='spark';spark.style.cssText=`left:${cell.offsetLeft}px;top:${cell.offsetTop}px;width:${cell.offsetWidth}px;height:${cell.offsetHeight}px;background:${before[r][c]||piece.color}`;
        els.board.parentElement.appendChild(spark);
        const delay=Math.hypot(r-midRow,c-midCol)*32;spark.animate([{opacity:1,transform:'scale(1)'},{opacity:1,transform:'scale(1.12)',filter:'brightness(1.5)',offset:.35},{opacity:0,transform:'scale(.2)'}],{duration:420,delay,easing:'ease-in',fill:'both'});setTimeout(()=>spark.remove(),440+delay);
      }else if(own.has(`${r},${c}`))cell.animate([{transform:'scale(.84)'},{transform:'scale(1.07)'},{transform:'scale(1)'}],{duration:190,easing:'ease-out'});
    }
  }
  function serializable(s){if(s.mode==='online')return{mode:s.mode,boards:s.boards,trayNumbers:s.trayNumbers,trays:s.trays,playerScores:s.playerScores,combos:s.combos,clearsSinceMiss:s.clearsSinceMiss,rescueUsed:s.rescueUsed,rescueMoves:s.rescueMoves,seed:s.seed,over:s.over};return{mode:s.mode,board:s.board,trayNumber:s.trayNumber,tray:s.tray,score:s.score,combo:s.combo,clearsSinceMiss:s.clearsSinceMiss,rescueUsed:s.rescueUsed,rescueMoves:s.rescueMoves,turn:s.turn,playerScores:s.playerScores,seed:s.seed,over:s.over};}
  function render(){renderBoard();renderTray();const online=state.mode==='online',p=playerIndex(),score=online?state.playerScores[p]:state.score,survival=online&&onlineSession?.matchType==='survival',rescueMoves=online?state.rescueMoves[p]:state.rescueMoves;els.score.textContent=score.toLocaleString();els.combo.textContent=online?(survival?'∞':formatTime(onlineSession?.remainingMs??180000)):(state.combo?`×${state.combo}`:'—');els.best.textContent=Math.max(score,Number(localStorage.getItem(bestKey())||0)).toLocaleString();els.hint.textContent=rescueMoves?`Rescue: ${rescueMoves} tiny block${rescueMoves===1?'':'s'} left`:'Drag a shape onto the board';els.deselect.classList.toggle('hidden',state.selected===null);if(online){const other=1-p,beforeStart=onlineSession?.startsAt&&Date.now()<onlineStartAt();els.middleLabel.textContent=survival?'Finish':'Time';els.modeLabel.textContent=survival?'LAST MOVE WINS':'LIVE SCORE RACE';els.opponentScore.textContent=state.playerScores[other];els.yourScore.textContent=state.playerScores[p];els.turnLabel.textContent=onlineSession?.status==='waiting'?'Waiting for player two':beforeStart?'Get ready':survival?'Stay alive':'Race in progress';renderOpponentBoard(state.boards[other]);}else if(state.mode!=='solo'){els.playerOne.classList.toggle('active',state.turn===0);els.playerTwo.classList.toggle('active',state.turn===1);els.playerOne.querySelector('b').textContent=state.playerScores[0];els.playerTwo.querySelector('b').textContent=state.playerScores[1];els.turnLabel.textContent=`${state.turn?'Megan':'George'}’s turn`;}}
  // Cells are kept and repainted, never rebuilt, so a redraw cannot interrupt a touch.
  function paintBoard(container,board,interactive=false){
    if(container.children.length!==SIZE*SIZE){container.innerHTML='';for(let i=0;i<SIZE*SIZE;i++){const cell=document.createElement(interactive?'button':'i'),r=Math.floor(i/SIZE),c=i%SIZE;if(interactive){cell.type='button';cell.setAttribute('role','gridcell');cell.addEventListener('pointerdown',()=>previewTap(r,c));cell.addEventListener('pointerenter',()=>previewTap(r,c));cell.addEventListener('focus',()=>previewTap(r,c));}container.appendChild(cell);}}
    for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++){const cell=container.children[r*SIZE+c],color=board[r][c];cell.className=color?'cell filled':'cell';if(color)cell.style.setProperty('--cell-color',color);if(interactive)cell.setAttribute('aria-label',`Row ${r+1}, column ${c+1}, ${color?'filled':'empty'}`);}
  }
  function renderBoard(){paintBoard(els.board,activeBoard(),true);} function renderOpponentBoard(board){paintBoard(els.opponentBoard,board,false);}
  function renderTray(){els.tray.innerHTML='';activeTray().forEach((piece,i)=>{const button=document.createElement('button');button.className='piece';button.style.setProperty('--piece-color',piece.color);button.setAttribute('aria-label',`Shape ${i+1}`);if(piece.used)button.classList.add('used');else if(!anyMove({board:activeBoard(),tray:[piece]})){button.classList.add('stuck');button.setAttribute('aria-label',`Shape ${i+1}, does not fit right now`);}if(state.selected===i)button.classList.add('selected');const {rows,cols}=pieceBounds(piece),grid=document.createElement('span');grid.className='mini-grid';grid.style.gridTemplateColumns=`repeat(${cols},1fr)`;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const dot=document.createElement('i');dot.className='mini-cell';if(piece.shape.some(p=>p[0]===r&&p[1]===c))dot.classList.add('on');grid.appendChild(dot);}button.appendChild(grid);button.addEventListener('click',event=>{if(piece.used||dragState)return;if(event.detail===0){state.selected=state.selected===i?null:i;render();}});button.addEventListener('pointerdown',event=>beginDrag(event,i,button));els.tray.appendChild(button);});}
  const cellAt=(r,c)=>els.board.children[r*SIZE+c];
  function clearPreview(){els.board.querySelectorAll('.cell.preview,.cell.blocked-preview,.cell.line-preview').forEach(cell=>cell.classList.remove('preview','blocked-preview','line-preview'));}
  function previewLines(board,piece,row,col){const placed=new Set(piece.shape.map(([r,c])=>`${row+r},${col+c}`)),rows=[],cols=[];for(let r=0;r<SIZE;r++)if(Array.from({length:SIZE},(_,c)=>board[r][c]||placed.has(`${r},${c}`)).every(Boolean))rows.push(r);for(let c=0;c<SIZE;c++)if(Array.from({length:SIZE},(_,r)=>board[r][c]||placed.has(`${r},${c}`)).every(Boolean))cols.push(c);return{rows,cols};}
  function preview(piece,{row,col,valid}){
    clearPreview();piece.shape.forEach(([r,c])=>{const cell=cellAt(row+r,col+c);if(!cell)return;cell.classList.add(valid?'preview':'blocked-preview');cell.style.setProperty('--piece-color',piece.color);});
    if(valid){const lines=previewLines(activeBoard(),piece,row,col);lines.rows.forEach(r=>{for(let c=0;c<SIZE;c++)cellAt(r,c).classList.add('line-preview');});lines.cols.forEach(c=>{for(let r=0;r<SIZE;r++)cellAt(r,c).classList.add('line-preview');});}
  }
  function previewTap(r,c){if(dragState)return;const piece=activeTray()[state.selected];if(piece&&!piece.used)preview(piece,targetFromCell(piece,r,c));}
  // One listener for the whole board, so a tap on the thin gap between cells still counts.
  function tapBoard(event){
    const piece=activeTray()[state.selected];if(dragState||!piece||piece.used)return;
    let r,c;const index=[...els.board.children].indexOf(event.target);
    if(index>=0){r=Math.floor(index/SIZE);c=index%SIZE;}else{const m=boardMetrics();r=clamp(Math.floor((event.clientY-m.y)/m.pitchY),0,SIZE-1);c=clamp(Math.floor((event.clientX-m.x)/m.pitchX),0,SIZE-1);}
    const target=targetFromCell(piece,r,c);clearPreview();place(target.row,target.col);
  }
  function flashInvalid(piece,row,col){piece.shape.forEach(([r,c])=>{if(row+r<SIZE&&col+c<SIZE){const cell=cellAt(row+r,col+c);cell.classList.add('invalid');setTimeout(()=>cell.classList.remove('invalid'),450);}});if(navigator.vibrate)navigator.vibrate(25);}
  function showToast(text){els.toast.textContent=text;els.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>els.toast.classList.remove('show'),1100);}
  function saveBest(){const score=state.mode==='online'?state.playerScores[playerIndex()]:state.score,key=bestKey();if(score>Number(localStorage.getItem(key)||0))localStorage.setItem(key,score);}
  // --- Dragging -----------------------------------------------------------
  const DRAG_START=6;
  // Touch and pencil carry the shape above the contact point so it stays visible.
  function dragLift(pointerType,piece,m){
    if(pointerType==='mouse')return 0;
    const half=(pieceBounds(piece).rows*m.pitchY-(m.pitchY-m.cell))/2;return half+(pointerType==='touch'?34:12);
  }
  // Near the bottom of the screen the lift eases off, so the last row is always within reach.
  function liftedY(y){
    const {metrics:m,lift,piece}=dragState;if(!lift)return y;
    const gap=m.pitchY-m.cell,height=pieceBounds(piece).rows*m.pitchY-gap,lowest=m.y+SIZE*m.pitchY-gap-height/2,reach=innerHeight-34,start=m.y+SIZE*m.pitchY/2;
    const missing=clamp(lowest-(reach-lift),0,lift),progress=clamp((y-start)/Math.max(1,reach-start),0,1);
    return y-lift+missing*progress;
  }
  function beginDrag(event,index,button){
    if(event.isPrimary===false||(event.pointerType==='mouse'&&event.button!==0))return;
    if(dragState)finishDrag(); // a drag whose release never arrived must not block the next one
    const piece=activeTray()[index];if(!piece||piece.used)return;event.preventDefault();
    const metrics=boardMetrics(),wasSelected=state.selected===index;state.selected=index;clearPreview();
    try{button.setPointerCapture(event.pointerId);}catch{}
    dragState={pointerId:event.pointerId,index,piece,wasSelected,source:button,startX:event.clientX,startY:event.clientY,lift:dragLift(event.pointerType,piece,metrics),metrics,dragging:false,ghost:null,target:null};
    document.addEventListener('pointermove',moveDrag,{passive:false,capture:true});document.addEventListener('pointerup',endDrag,{capture:true});document.addEventListener('pointercancel',cancelDrag,{capture:true});
  }
  function startDragVisual(){
    const {piece,source,metrics,lift}=dragState,ghost=document.createElement('div'),small=source.querySelector('.mini-grid'),grid=small.cloneNode(true),scale=small.getBoundingClientRect().width/(pieceBounds(piece).cols*metrics.pitchX);
    ghost.className='drag-ghost';ghost.style.setProperty('--piece-color',piece.color);ghost.style.setProperty('--drag-cell',`${metrics.cell}px`);ghost.style.setProperty('--drag-gap',`${metrics.pitchX-metrics.cell}px`);ghost.appendChild(grid);document.body.appendChild(ghost);
    if(!calmMotion.matches&&grid.animate)grid.animate([{transform:`translateY(${lift}px) scale(${scale})`},{transform:'none'}],{duration:110,easing:'ease-out'});
    dragState.ghost=ghost;dragState.dragging=true;source.classList.add('dragging');document.body.classList.add('is-dragging');
  }
  function updateDragTarget(clientX,clientY){
    const drag=dragState,y=liftedY(clientY);drag.ghost.style.transform=`translate3d(${clientX}px,${y}px,0) translate(-50%,-50%)`;
    const next=targetFromPoint(drag.piece,clientX,y,drag.metrics,drag.target),last=drag.target;drag.target=next;
    if(next?.row===last?.row&&next?.col===last?.col&&next?.valid===last?.valid)return;
    if(next)preview(drag.piece,next);else clearPreview();
    els.board.classList.toggle('drag-valid',Boolean(next?.valid));els.board.classList.toggle('drag-invalid',Boolean(next&&!next.valid));
  }
  function moveDrag(event){
    if(!dragState||event.pointerId!==dragState.pointerId)return;event.preventDefault();
    if(!dragState.dragging){if(Math.hypot(event.clientX-dragState.startX,event.clientY-dragState.startY)<DRAG_START)return;startDragVisual();}
    updateDragTarget(event.clientX,event.clientY);
  }
  function finishDrag(sendHome=false){
    const finished=dragState;if(!finished)return null;dragState=null;
    document.removeEventListener('pointermove',moveDrag,true);document.removeEventListener('pointerup',endDrag,true);document.removeEventListener('pointercancel',cancelDrag,true);
    try{if(finished.source.hasPointerCapture(finished.pointerId))finished.source.releasePointerCapture(finished.pointerId);}catch{}
    finished.source.classList.remove('dragging');document.body.classList.remove('is-dragging');els.board.classList.remove('drag-valid','drag-invalid');clearPreview();
    const ghost=finished.ghost;
    if(ghost&&sendHome&&!calmMotion.matches&&ghost.animate){const home=finished.source.getBoundingClientRect();ghost.animate([{},{transform:`translate3d(${home.left+home.width/2}px,${home.top+home.height/2}px,0) translate(-50%,-50%) scale(.4)`,opacity:.2}],{duration:170,easing:'ease-in',fill:'forwards'});setTimeout(()=>ghost.remove(),180);}else ghost?.remove();
    return finished;
  }
  function endDrag(event){
    if(!dragState||event.pointerId!==dragState.pointerId)return;event.preventDefault();
    if(dragState.dragging)updateDragTarget(event.clientX,event.clientY);
    const {dragging,target,piece,index,wasSelected}=dragState;finishDrag(!target?.valid);
    if(!dragging){state.selected=wasSelected?null:index;render();return;}
    if(target?.valid){state.selected=index;place(target.row,target.col);return;}
    state.selected=null;render();if(target)flashInvalid(piece,target.row,target.col);
  }
  function cancelDrag(event){if(!dragState||(event?.pointerId!==undefined&&event.pointerId!==dragState.pointerId))return;finishDrag(true);state.selected=null;render();}
  // --- Saved local game ---------------------------------------------------
  const SAVE_KEY='mosaic-mates-saved-game';
  function readSave(){try{const saved=JSON.parse(localStorage.getItem(SAVE_KEY));return saved?.state&&['solo','coop','race'].includes(saved.state.mode)&&!saved.state.over?saved:null;}catch{return null;}}
  function writeSave(saved){try{if(saved)localStorage.setItem(SAVE_KEY,JSON.stringify(saved));else localStorage.removeItem(SAVE_KEY);}catch{}}
  function saveGame(){if(state.mode!=='online')writeSave(state.over?null:{open:true,state:serializable(state)});}
  function setSaveOpen(open){const saved=readSave();if(saved)writeSave({...saved,open});}
  function resumeGame(){const saved=readSave();if(!saved)return;writeSave({...saved,open:true});start(saved.state.mode,normalizeState(saved.state));}
  function showContinue(){const saved=readSave(),names={solo:'Solo Glow',coop:'Shared Spark',race:'Score Race'};els.continueGame.classList.toggle('hidden',!saved);if(saved)els.continueDetail.textContent=`${names[saved.state.mode]} · ${Number(saved.state.score||0).toLocaleString()} points`;}
  function formatTime(ms){const total=Math.max(0,Math.ceil(ms/1000));return`${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`;}
  function onlineStartAt(){return(onlineSession?.startsAt||0)+COUNTDOWN_MS;}
  function setCountdown(text){if(els.countdownValue.textContent===text)return;els.countdownValue.textContent=text;els.countdownValue.style.animation='none';void els.countdownValue.offsetWidth;els.countdownValue.style.animation='';}
  function showCountdown(show){els.countdownOverlay.classList.toggle('show',show);els.countdownOverlay.setAttribute('aria-hidden',String(!show));}
  function updateTimer(){if(!onlineSession||onlineSession.status!=='playing'||!onlineSession.startsAt){showCountdown(false);return;}const now=Date.now(),untilStart=onlineStartAt()-now,survival=onlineSession.matchType==='survival';if(untilStart>0){els.countdownMode.textContent=survival?'LAST MOVE WINS':'3-MINUTE SCORE RACE';setCountdown(untilStart>3000?'READY':String(Math.max(1,Math.ceil(untilStart/1000))));showCountdown(true);onlineSession.remainingMs=survival?Infinity:onlineSession.durationMs;els.combo.textContent=survival?'∞':formatTime(onlineSession.durationMs);return;}if(untilStart>-GO_MS){setCountdown('GO!');showCountdown(true);}else{showCountdown(false);els.roomStatusText.textContent=`${survival?'Last move wins':'3-minute score race'} · Live`;els.turnLabel.textContent=survival?'Stay alive':'Race in progress';}onlineSession.remainingMs=survival?Infinity:Math.max(0,onlineSession.durationMs-(now-onlineStartAt()));els.combo.textContent=survival?'∞':formatTime(onlineSession.remainingMs);if(survival&&state.over.some(Boolean)&&!onlineSession.endedShown){onlineSession.endedShown=true;endGame();}else if(!survival&&onlineSession.remainingMs<=0&&!onlineSession.endedShown){onlineSession.endedShown=true;endGame();}}
  function endGame(){cancelDrag();saveBest();const scores=state.playerScores||[0,0],survival=state.mode==='online'&&onlineSession?.matchType==='survival';if(survival){const loser=state.over[0]&&!state.over[1]?0:state.over[1]&&!state.over[0]?1:null;$('#modalEyebrow').textContent='No moves left';$('#modalTitle').textContent=loser===null?'Perfect tie':`${loser===0?'Megan':'George'} wins`;$('#modalBody').textContent=loser===null?'Neither board has another move.':`${loser===0?'George':'Megan'} ran out of moves. Final score: ${scores[0]}–${scores[1]}.`;}else{$('#modalEyebrow').textContent=state.mode==='online'?'Time is up':'Board complete';$('#modalTitle').textContent=(state.mode==='race'||state.mode==='online')?(scores[0]===scores[1]?'Perfect tie':`${scores[0]>scores[1]?'George':'Megan'} wins`):'Beautifully played';$('#modalBody').textContent=(state.mode==='race'||state.mode==='online')?`Final score: ${scores[0]}–${scores[1]}.`:`You built a score of ${state.score.toLocaleString()}.`;}els.modal.classList.add('open');}
  function leaveOnline(){onlineSession?.unsubscribe?.();clearInterval(onlineSession?.timerId);onlineSession=null;history.replaceState(null,'',location.pathname);}
  function goHome(){finishDrag();leaveOnline();setSaveOpen(false);showContinue();els.game.classList.remove('active');els.home.classList.add('active');els.modal.classList.remove('open');}
  function roomCode(){return Array.from({length:6},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join('');}
  function normalizeCode(value){return value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);}
  async function loadFirebase(){const config=window.MOSAIC_FIREBASE_CONFIG;if(!config)throw new Error('Online rooms are built but the dedicated Firebase project still needs connecting.');if(!firebasePromise)firebasePromise=Promise.all([import('https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js')]).then(([appApi,authApi,databaseApi])=>{const app=appApi.initializeApp(config);return{authApi,databaseApi,auth:authApi.getAuth(app),db:databaseApi.getDatabase(app)};});const firebase=await firebasePromise;if(!firebase.auth.currentUser)await firebase.authApi.signInAnonymously(firebase.auth);return firebase;}
  async function createRoom(){const firebase=await loadFirebase();let code,ref;for(let tries=0;tries<8;tries++){code=roomCode();ref=firebase.databaseApi.ref(firebase.db,`rooms/${code}`);if(!(await firebase.databaseApi.get(ref)).exists())break;}const initial=newState('online');await firebase.databaseApi.set(ref,{hostUid:firebase.auth.currentUser.uid,status:'waiting',createdAt:firebase.databaseApi.serverTimestamp(),matchType:onlineMatchType,durationMs:180000,round:1,state:serializable(initial)});beginOnline(firebase,ref,code,0,'waiting',initial,{matchType:onlineMatchType,durationMs:180000,round:1});}
  async function joinRoom(){const code=normalizeCode(els.roomCodeInput.value);if(code.length!==6)throw new Error('Enter the six-character code from the other iPad.');const firebase=await loadFirebase(),ref=firebase.databaseApi.ref(firebase.db,`rooms/${code}`),snap=await firebase.databaseApi.get(ref);if(!snap.exists())throw new Error('That room could not be found.');const room=snap.val();if(room.status!=='waiting'||room.guestUid)throw new Error('That room already has two players.');await firebase.databaseApi.set(firebase.databaseApi.child(ref,'guestUid'),firebase.auth.currentUser.uid);await firebase.databaseApi.update(ref,{status:'playing',startsAt:firebase.databaseApi.serverTimestamp()});beginOnline(firebase,ref,code,1,'playing',normalizeState(room.state),{matchType:room.matchType||'timed',durationMs:room.durationMs||180000,round:Number(room.round||1)});}
  function beginOnline(firebase,roomRef,code,p,status,initial,options={}){onlineSession?.unsubscribe?.();clearInterval(onlineSession?.timerId);onlineSession={firebase,roomRef,code,playerIndex:p,status,matchType:options.matchType||'timed',remainingMs:options.durationMs||180000,durationMs:options.durationMs||180000,startsAt:null,round:Number(options.round||1),endedShown:false,rematchPending:false,unsubscribe:null,timerId:null};els.roomCodeDisplay.textContent=code;history.replaceState(null,'',`${location.pathname}?room=${code}`);start('online',normalizeState(initial));onlineSession.timerId=setInterval(updateTimer,100);onlineSession.unsubscribe=firebase.databaseApi.onValue(roomRef,snap=>{if(!snap.exists()){els.roomStatusText.textContent='Room closed';return;}const room=snap.val(),incomingRound=Number(room.round||1),newRound=incomingRound>onlineSession.round;let dragging=Boolean(dragState),selected=dragState?.index;const wasWaiting=onlineSession.status==='waiting';if(newRound){if(dragState)finishDrag();dragging=false;selected=null;onlineSession.round=incomingRound;onlineSession.endedShown=false;onlineSession.rematchPending=false;els.modal.classList.remove('open');$('#playAgain').disabled=false;$('#playAgain').textContent='Play again';}onlineSession.status=room.status;onlineSession.matchType=room.matchType||'timed';onlineSession.durationMs=room.durationMs||180000;onlineSession.startsAt=room.startsAt||null;if(wasWaiting&&room.status==='playing')onlineSession.endedShown=false;const chosen=newRound?null:activeTray()[state.selected];if(!dragging&&chosen)selected=state.selected;state=normalizeState(room.state);const same=activeTray()[selected];if(dragging||(chosen&&same&&!same.used&&same.id===chosen.id))state.selected=selected;const label=onlineSession.matchType==='survival'?'Last move wins':'3-minute score race',beforeStart=room.status==='playing'&&Date.now()<onlineStartAt();els.roomStatusText.textContent=room.status==='waiting'?`${label} · Waiting for player two…`:beforeStart?'Both players joined · Get ready…':`${label} · Live`;updateTimer();if(dragging){const other=1-playerIndex();els.opponentScore.textContent=state.playerScores[other];els.yourScore.textContent=state.playerScores[playerIndex()];renderOpponentBoard(state.boards[other]);}else render();});}
  async function requestRematch(){if(!onlineSession||onlineSession.rematchPending)return;const button=$('#playAgain'),requestedRound=onlineSession.round;onlineSession.rematchPending=true;button.disabled=true;button.textContent='Starting…';try{const snap=await onlineSession.firebase.databaseApi.get(onlineSession.roomRef);if(!snap.exists())throw new Error('This room is no longer available.');const room=snap.val(),currentRound=Number(room.round||1);if(currentRound>requestedRound)return;await onlineSession.firebase.databaseApi.update(onlineSession.roomRef,{round:currentRound+1,startsAt:onlineSession.firebase.databaseApi.serverTimestamp(),state:serializable(newOnlineState())});}catch(error){const latest=await onlineSession.firebase.databaseApi.get(onlineSession.roomRef).catch(()=>null);if(!latest?.exists()||Number(latest.val().round||1)<=requestedRound){onlineSession.rematchPending=false;button.disabled=false;button.textContent='Play again';showToast(error?.message||'Could not start the rematch');}}}
  function inviteUrl(){return onlineSession?`${location.origin}${location.pathname}?room=${onlineSession.code}`:location.href;}
  async function copyInvite(){if(!onlineSession)return;await navigator.clipboard.writeText(onlineSession.code);showToast('Room code copied');}
  async function shareInvite(){if(!onlineSession)return;const data={title:'Join my Mosaic Mates room',text:`Join my Mosaic Mates room ${onlineSession.code}`,url:inviteUrl()};if(navigator.share){try{await navigator.share(data);return;}catch(error){if(error?.name==='AbortError')return;}}try{await navigator.clipboard.writeText(inviteUrl());showToast('Invite link copied');}catch{showToast('Could not share this invite');}}
  function setOnlineAction(action){onlineAction=action;document.querySelectorAll('[data-online-action]').forEach(b=>b.classList.toggle('active',b.dataset.onlineAction===action));els.roomCodeField.classList.toggle('hidden',action!=='join');els.matchTypeField.classList.toggle('hidden',action==='join');els.onlineStart.textContent=action==='join'?'Join private room':'Create private room';els.onlineError.textContent='';}
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>start(b.dataset.mode)));$('#backButton').addEventListener('click',goHome);$('#restartButton').addEventListener('click',()=>state.mode==='online'?showToast('Finish this round before starting another'):start(state.mode));$('#playAgain').addEventListener('click',()=>state.mode==='online'?requestRematch():start(state.mode));$('#modalHome').addEventListener('click',goHome);els.deselect.addEventListener('click',()=>{state.selected=null;render();});els.board.addEventListener('pointerleave',()=>{if(!dragState)clearPreview();});els.board.addEventListener('click',tapBoard);els.continueGame.addEventListener('click',resumeGame);window.addEventListener('resize',()=>cancelDrag());
  $('#onlinePreview').addEventListener('click',()=>{els.onlineModal.classList.add('open');els.onlineModal.setAttribute('aria-hidden','false');setOnlineAction('create');});$('#closeOnline').addEventListener('click',()=>els.onlineModal.classList.remove('open'));document.querySelectorAll('[data-online-action]').forEach(b=>b.addEventListener('click',()=>setOnlineAction(b.dataset.onlineAction)));document.querySelectorAll('[data-match-type]').forEach(button=>button.addEventListener('click',()=>{onlineMatchType=button.dataset.matchType;document.querySelectorAll('[data-match-type]').forEach(option=>option.classList.toggle('active',option===button));}));els.roomCodeInput.addEventListener('input',()=>els.roomCodeInput.value=normalizeCode(els.roomCodeInput.value));els.onlineStart.addEventListener('click',async()=>{els.onlineError.textContent='';els.onlineStart.disabled=true;els.onlineStart.textContent='Connecting…';try{if(onlineAction==='create')await createRoom();else await joinRoom();}catch(error){els.onlineError.textContent=error.message;setOnlineAction(onlineAction);}finally{els.onlineStart.disabled=false;}});$('#copyRoomCode').addEventListener('click',copyInvite);$('#shareRoom').addEventListener('click',shareInvite);
  const linked=normalizeCode(new URLSearchParams(location.search).get('room')||'');if(!linked&&readSave()?.open)resumeGame();else showContinue();if(linked){els.onlineModal.classList.add('open');setOnlineAction('join');els.roomCodeInput.value=linked;}window.APP_UPDATE={canReload:()=>!onlineSession};if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
