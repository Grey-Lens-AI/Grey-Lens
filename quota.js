const LIMITS = {daily:20, interval:300000};
function budgetState(u={}, now=Date.now()) {
 const day=new Date(now).toISOString().slice(0,10);
 return u.day===day?u:{day,count:0,nextAt:u.nextAt||0};
}
function budgetWait(u,now=Date.now()) {
 u=budgetState(u,now);
 return Math.max(u.nextAt||0,u.count>=LIMITS.daily?Date.parse(u.day+'T00:00:00Z')+86400000:0);
}
