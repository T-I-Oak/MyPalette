function diceHitTestingFixture(){return `
    <body class="theme-atelier"><div id="host"><div id="dice"></div></div>
    <style>body{margin:0}#host{position:absolute;left:10px;top:10px;width:536px;height:260px;transform-origin:top left}#dice{width:536px;height:260px;position:relative;overflow:hidden;min-height:0;border-radius:12px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}#dice>canvas{display:block;width:100%;height:100%}</style>
    <script type="module">
    import './src/ui/theme.css';import './src/ui/textures.css';import './src/dice/layout.css';import './src/dice/states.css';
    import {DiceScene} from './src/dice/DiceScene.js';import {DiceGroup} from './src/dice/DiceGroup.js';
    import {loadResultGraphics} from './src/dice/resultGraphics.js';
    import {resultContainsPoint} from './src/dice/resultHitTesting.js';
    import {createResultOracle} from './scripts/lib/diceHitOracle.js';
    import * as THREE from './node_modules/three/build/three.module.js';
    const group=new DiceGroup();
    for(const [id,x,z,face] of [['A',0,-1.05,{color:'red',material:'airbrush'}],['B',0,1.05,{color:'blue',material:'pastel'}],['C',2.1,0,{special:'fame1'}]]){
     const die=group.add({id,faces:Array.from({length:6},()=>face),position:{x,y:1,z}});die.begin();die.settle(0);
    }
    window.taps=[];window.scene=new DiceScene(document.querySelector('#dice'),group,await loadResultGraphics(),()=>{},
     {draggable:true,onTap:id=>window.taps.push(id)});
    window.hit=resultContainsPoint;window.THREE=THREE;window.createResultOracle=createResultOracle;
    </script>`;}
module.exports={diceHitTestingFixture};
