window.FBAForms={
 create(type,data,creator){return {id:crypto.randomUUID(),type,data,status:'DRAFT',createdBy:creator,createdAt:new Date().toISOString()};},
 submit(f){return FBAWorkflow.submit(f)},
 approve(f,u){return FBAWorkflow.approve(f,u)},
 reject(f,u,r){return FBAWorkflow.reject(f,u,r)}
};
