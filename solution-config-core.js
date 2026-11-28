const SolutionConfigCore=(()=>{
  const products=new Map(PRODUCTS.map(product=>[product.id,product]));

  function getPresetItems(presetId){
    const preset=SOLUTION_PRESETS[presetId];
    if(!preset) return [];
    return preset.items.map(key=>{
      const placement=SOLUTION_PLACEMENTS[key];
      return {key,...placement,product:products.get(placement.productId)};
    }).filter(item=>item.product);
  }

  function getPresetStats(presetId){
    const items=getPresetItems(presetId);
    return {
      devices:items.reduce((sum,item)=>sum+item.quantity,0),
      types:new Set(items.map(item=>item.product.id)).size,
      rooms:new Set(items.map(item=>item.room)).size
    };
  }

  function getRoomItems(presetId,room){
    return getPresetItems(presetId).filter(item=>item.room===room);
  }

  return {getPresetItems,getPresetStats,getRoomItems};
})();
