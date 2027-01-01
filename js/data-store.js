/* Supabase-only persistence adapter for Monir Digital Center business records. */
(() => {
  "use strict";
  const client = window.MDC_SUPABASE;
  const fail = (error) => { if (error) throw error; };
  const uid = () => window.MDC_CURRENT_USER?.id || null;
  const localDate = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const birthFromDb = r => ({ id:r.id, date:r.application_date, name:r.customer_name, dob:r.date_of_birth, applicationNo:r.application_no || "", type:r.application_type || "", mobile:r.mobile || "", village:r.village || "", comment:r.comment || "", fee:Number(r.fee || 0), total:Number(r.total || 0), paid:Number(r.paid || 0), delivery:r.delivery_status || "received" });
  const orderFromDb = r => ({ id:r.id, date:r.order_date, name:r.customer_name, mobile:r.mobile || "", service:r.service_name || "", total:Number(r.total || 0), paid:Number(r.paid || 0), comment:r.comment || "" });
  const accountFromDb = r => ({ id:r.id, date:r.entry_date, type:r.entry_type, category:r.category || "", amount:Number(r.amount || 0), note:r.note || "" });
  let importingBackup = false;
  const check = (result) => { if (result.error) throw result.error; return result.data; };
  async function loadAll() {
    if (!client || !uid()) throw new Error("Supabase লগইন পাওয়া যায়নি।");
    const [b,o,a,s,p,c] = await Promise.all([
      client.from("birth_applications").select("*").order("application_date",{ascending:false}),
      client.from("orders").select("*").order("order_date",{ascending:false}),
      client.from("accounts").select("*").order("entry_date",{ascending:false}),
      client.from("services").select("name,sort_order").order("sort_order",{ascending:true}),
      client.from("payment_transactions").select("*").order("received_on",{ascending:false}),
      client.from("monthly_closings").select("*").order("month_start",{ascending:false})
    ]);
    return {
      births:check(b).map(birthFromDb), orders:check(o).map(orderFromDb),
      accounts:check(a).map(accountFromDb), services:check(s).map(x=>x.name),
      payments:check(p).map(x=>({id:x.id,sourceType:x.source_type,sourceId:x.source_id,amount:Number(x.amount),method:x.payment_method,date:x.received_on,note:x.note||"",createdAt:x.created_at})),
      monthlyClosings:check(c).map(x=>({monthStart:x.month_start,closedAt:x.closed_at,snapshot:x.snapshot,note:x.note||""}))
    };
  }
  async function saveBirth(x) {
    const actor=uid();
    const existing=check(await client.from("birth_applications").select("paid").eq("id",x.id).maybeSingle());
    const oldPaid=Number(existing?.paid||0), requested=Number(x.paid||0);
    if(!importingBackup && existing && requested < oldPaid) throw new Error("আগের জমা কমানো যাবে না; হিসাব সংশোধনের জন্য প্রধান প্রশাসকের সহায়তা নিন।");
    const delta=importingBackup?0:Math.max(0,requested-oldPaid);
    const row={id:x.id,application_date:x.date,customer_name:x.name,date_of_birth:x.dob,application_no:x.applicationNo||null,application_type:x.type||"",mobile:x.mobile||"",village:x.village||"",comment:x.comment||"",fee:Number(x.fee||0),total:Number(x.total||0),paid:importingBackup?(existing?oldPaid:requested):oldPaid,delivery_status:x.delivery||"received",updated_by:actor};
    check(await client.from("birth_applications").upsert(row,{onConflict:"id"}));
    if(delta>0) check(await client.from("payment_transactions").insert({source_type:"birth",source_id:x.id,amount:delta,payment_method:"cash",received_on:localDate(),created_by:actor}));
  }
  async function deleteBirth(id){check(await client.from("birth_applications").delete().eq("id",id));}
  async function saveOrder(x){
    const actor=uid();
    const existing=check(await client.from("orders").select("paid").eq("id",x.id).maybeSingle());
    const oldPaid=Number(existing?.paid||0), requested=Number(x.paid||0);
    if(!importingBackup && existing && requested < oldPaid) throw new Error("আগের জমা কমানো যাবে না; হিসাব সংশোধনের জন্য প্রধান প্রশাসকের সহায়তা নিন।");
    const delta=importingBackup?0:Math.max(0,requested-oldPaid);
    const row={id:x.id,order_date:x.date,customer_name:x.name,mobile:x.mobile||"",service_name:x.service||"",total:Number(x.total||0),paid:importingBackup?(existing?oldPaid:requested):oldPaid,comment:x.comment||"",updated_by:actor};
    check(await client.from("orders").upsert(row,{onConflict:"id"}));
    if(delta>0) check(await client.from("payment_transactions").insert({source_type:"order",source_id:x.id,amount:delta,payment_method:"cash",received_on:localDate(),created_by:actor}));
  }
  async function deleteOrder(id){check(await client.from("orders").delete().eq("id",id));}
  async function saveAccount(x){
    const actor=uid();
    const row={id:x.id,entry_date:x.date,entry_type:x.type,category:x.category||"",amount:Number(x.amount||0),note:x.note||"",updated_by:actor};
    check(await client.from("accounts").upsert(row,{onConflict:"id"}));
  }
  async function deleteAccount(id){check(await client.from("accounts").delete().eq("id",id));}
  async function saveServices(names){
    const existing=check(await client.from("services").select("id,name"));
    const keep=new Set(names);
    const remove=existing.filter(x=>!keep.has(x.name)).map(x=>x.id);
    if(remove.length) check(await client.from("services").delete().in("id",remove));
    for(let i=0;i<names.length;i++) check(await client.from("services").upsert({name:names[i],sort_order:i},{onConflict:"name"}));
  }
  async function recordPayment(x){
    const actor=uid();
    if(!["birth","order"].includes(x.sourceType)) throw new Error("সেবার ধরন সঠিক নয়");
    if(!(Number(x.amount)>0)) throw new Error("জমার পরিমাণ সঠিক দিন");
    check(await client.from("payment_transactions").insert({
      source_type:x.sourceType,source_id:x.sourceId,amount:Number(x.amount),
      payment_method:"cash",received_on:x.date||localDate(),
      note:x.note||"",created_by:actor
    }));
  }
  async function closeMonth(monthStart,note=""){
    return check(await client.rpc("close_month",{p_month_start:monthStart,p_note:note}));
  }
  async function importAll(d){
    // Merge by stable UUID; preserve existing paid totals and never backdate unknown historical receipts.
    importingBackup=true;
    try {
      for(const x of d.births) await saveBirth(x);
      for(const x of d.orders) await saveOrder(x);
      for(const x of d.accounts) await saveAccount(x);
      if(d.services.length) {
        const current=check(await client.from("services").select("name").order("sort_order",{ascending:true})).map(x=>x.name);
        await saveServices([...new Set([...current,...d.services])]);
      }
    } finally { importingBackup=false; }
  }
  window.MDCDataStore=Object.freeze({loadAll,saveBirth,deleteBirth,saveOrder,deleteOrder,saveAccount,deleteAccount,saveServices,recordPayment,closeMonth,importAll});
})();
