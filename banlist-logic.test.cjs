const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const test=require("node:test");
const vm=require("node:vm");

const source=readFileSync(join(__dirname,"app.js"),"utf8");
const logic=source.slice(0,source.indexOf('elements.nameSearch.addEventListener'));

function run(expression){
  const element={value:"all",options:[],querySelectorAll:()=>[],addEventListener(){}};
  const sandbox={
    document:{querySelector:()=>element,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem(){}},
    console,
  };
  vm.runInNewContext(`${logic}\nglobalThis.answer=JSON.parse(JSON.stringify(${expression}));`,sandbox);
  return JSON.parse(JSON.stringify(sandbox.answer));
}

test("Edict loads its overframe by Duelingbook ID; other cards need no placeholder",async()=>{
  const manifest=JSON.parse(readFileSync(join(__dirname,"overframes/manifest.json"),"utf8"));
  let requests=0;
  const sandbox={
    fetch:async()=>{requests++;return {ok:true,json:async()=>manifest};},
    document:{createElement:()=>({append(image){this.image=image;}})},
    Image:class {set src(value){this.url=value;this.onload();}},
    console,
  };
  vm.runInNewContext(source.slice(source.indexOf("let overframeManifest"),source.indexOf("function showCard(")),sandbox);
  const links=[];
  const container={isConnected:true,append:link=>links.push(link)};
  await sandbox.appendOverframe({duelingbookId:6012052,name:"Edict"},container);
  await sandbox.appendOverframe({duelingbookId:1},container);
  await sandbox.appendOverframe({duelingbookId:6012052},{...container,isConnected:false});
  assert.equal(requests,1);
  assert.equal(links.length,1);
  assert.equal(links[0].image.url,manifest.cards[6012052].imageUrl);
  assert.equal(links[0].href,links[0].image.url);
});

test("level, rank, and link labels resolve to a shared numeric rating",()=>{
  const result=run(`[
    ratingValue({levelRankLink:"Level 8"}),
    ratingValue({levelRankLink:"Rank 4"}),
    ratingValue({levelRankLink:"Link 3"}),
    ratingValue({levelRankLink:"Link-2"}),
    ratingValue({levelRankLink:""})
  ]`);
  assert.deepEqual(result,[8,4,3,2,null]);
});

test("rating filter finds matching Levels, Ranks, and Link Ratings",()=>{
  const result=run(`(()=>{
    state.cards=[
      {id:1,name:"Level Monster",status:"unlimeade",source:"custom",cardType:"Effect Monster",levelRankLink:"Level 4"},
      {id:2,name:"Xyz Monster",status:"limeade",source:"custom",cardType:"Xyz Monster",levelRankLink:"Rank 4"},
      {id:3,name:"Link Monster",status:"banned",source:"custom",cardType:"Link Monster",levelRankLink:"Link 3"},
      {id:4,name:"Spell",status:"unlimeade",source:"official",cardType:"Spell Card"}
    ];
    state.rating="4";
    return getVisibleCards().map(card=>card.name);
  })()`);
  assert.deepEqual(result,["Level Monster","Xyz Monster"]);
});

test("rating sorting keeps unrated cards last in either direction",()=>{
  const result=run(`(()=>{
    state.cards=[
      {id:1,name:"Level Eight",status:"unlimeade",source:"custom",cardType:"Effect Monster",levelRankLink:"Level 8"},
      {id:2,name:"Rank Four",status:"limeade",source:"custom",cardType:"Xyz Monster",levelRankLink:"Rank 4"},
      {id:3,name:"Spell",status:"banned",source:"official",cardType:"Spell Card"}
    ];
    state.sort="rating-desc";
    return getVisibleCards().map(card=>card.name);
  })()`);
  assert.deepEqual(result,["Level Eight","Rank Four","Spell"]);
});

