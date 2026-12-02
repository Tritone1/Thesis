jest.mock('../config/database',()=>({query:jest.fn()}));
const {validateFilters,cosine,selectProducts,retrieve,runShopping}=require('../services/groundedShoppingService');
test('validates bounded explicit price filters',()=>{
  expect(validateFilters({term:' shoes ',maxPrice:50})).toEqual({term:'shoes',maxPrice:50});
  expect(validateFilters({term:'shoes'}).maxPrice).toBeNull();
  for(const maxPrice of [-1,Infinity,'50']) expect(()=>validateFilters({term:'shoes',maxPrice})).toThrow();
  expect(()=>validateFilters({term:'shoes',sql:'bad'})).toThrow();
});
test('cosine rejects malformed vectors',()=>{
  expect(cosine([1,0],[1,0])).toBe(1);
  expect(cosine([1,0],[0,1])).toBe(0);
  expect(()=>cosine([1],[1,0])).toThrow();
  expect(()=>cosine([0],[1])).toThrow();
});
test('rejects invented product ids and preserves database objects',()=>{
  const rows=[{id:'a',price:20},{id:'b',price:30}];
  expect(selectProducts({productIds:['b','b','a']},rows)).toEqual([rows[1],rows[0]]);
  expect(()=>selectProducts({productIds:['invented']},rows)).toThrow();
  expect(()=>selectProducts({productIds:['a'],price:1},rows)).toThrow();
});
test('retrieval uses parameters for query and maximum price',async()=>{
  const query=jest.fn().mockResolvedValue({rows:[]});
  await retrieve({term:"shoe%' OR true",maxPrice:25},query);
  expect(query.mock.calls[0][0]).toContain('p.in_stock=true');
  expect(query.mock.calls[0][1]).toEqual(["shoe%' OR true",25]);
});
test('grounded pipeline rechecks selected products before returning',async()=>{
  const candidate={id:'a',name:'Shoes',price:20,description:'Running shoes',slug:'shoes'};
  const query=jest.fn().mockResolvedValueOnce({rows:[candidate]}).mockResolvedValueOnce({rows:[]});
  const genAI={getGenerativeModel:jest.fn().mockReturnValueOnce({generateContent:async()=>({response:{functionCalls:()=>[{name:'search_catalog',args:{term:'shoes',maxPrice:25}}]}})}).mockReturnValueOnce({generateContent:async()=>({response:{text:()=>JSON.stringify({productIds:['a']})}})})};
  const result=await runShopping({message:'shoes under 25',history:[],genAI,modelName:'test',query});
  expect(result.products).toEqual([]);
  expect(query.mock.calls[1][1]).toEqual([['a'],25]);
});
