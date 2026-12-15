/* Supabase-only persistence adapter for Monir Digital Center business records. */
(() => {
  "use strict";
  const client = window.MDC_SUPABASE;
  const fail = (error) => { if (error) throw error; };
  const uid = () => window.MDC_CURRENT_USER?.id || null;
  const birthFromDb = r => ({ id:r.id, date:r.application_date, name:r.customer_name, dob:r.date_of_birth, applicationNo:r.application_no || "", type:r.application_type || "", mobile:r.mobile || "", village:r.village || "", comment:r.comment || "", fee:Number(r.fee || 0), total:Number(r.total || 0), paid:Number(r.paid || 0), delivery:r.delivery_status || "received" });
  const orderFromDb = r => ({ id:r.id, date:r.order_date, name:r.customer_name, mobile:r.mobile || "", service:r.service_name || "", total:Number(r.total || 0), paid:Number(r.paid || 0), comment:r.comment || "" });
  const accountFromDb = r => ({ id:r.id, date:r.entry_date, type:r.entry_type, category:r.category || "", amount:Number(r.amount || 0), note:r.note || "" });
  const check = (result) => { if (result.error) throw result.error; return result.data; };
  async function loadAll() {
    if (!client || !uid()) throw new Error("Supabase লগইন পাওয়া যায়নি।");
    const [b,o,a,s] = await Promise.all([
      client.from("birth_applications").select("*").order("application_date",{ascending:false}),
      client.from("orders").select("*").order("order_date",{ascending:false}),
      client.from("accounts").select("*").order("entry_date",{ascending:false}),
      client.from("services").select("name,sort_order").order("sort_order",{ascending:true})
    ]);
    return { births:check(b).map(birthFromDb), orders:check(o).map(orderFromDb), accounts:check(a).map(accountFromDb), services:check(s).map(x=>x.name) };
  }
  async function saveBirth(x) {
    const actor=uid();
    const row={id:x.id,application_date:x.date,customer_name:x.name,date_of_birth:x.dob,application_no:x.applicationNo||null,application_type:x.type||"",mobile:x.mobile||"",village:x.village||"",comment:x.comment||"",fee:Number(x.fee||0),total:Number(x.total||0),paid:Number(x.paid||0),delivery_status:x.delivery||"received",updated_by:actor};
    check(await client.from("birth_applications").upsert(row,{onConflict:"id"}));
  }
  async function deleteBirth(id){check(await client.from("birth_applications").delete().eq("id",id));}
  async function saveOrder(x){
    const actor=uid();
    const row={id:x.id,order_date:x.date,customer_name:x.name,mobile:x.mobile||"",service_name:x.service||"",total:Number(x.total||0),paid:Number(x.paid||0),comment:x.comment||"",updated_by:actor};
    check(await client.from("orders").upsert(row,{onConflict:"id"}));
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
  async function importAll(d){
    // Merge by stable UUID; never delete existing records during import.
    for(const x of d.births) await saveBirth(x);
    for(const x of d.orders) await saveOrder(x);
    for(const x of d.accounts) await saveAccount(x);
    if(d.services.length) {
      const current=check(await client.from("services").select("name").order("sort_order",{ascending:true})).map(x=>x.name);
      await saveServices([...new Set([...current,...d.services])]);
    }
  }
  window.MDCDataStore=Object.freeze({loadAll,saveBirth,deleteBirth,saveOrder,deleteOrder,saveAccount,deleteAccount,saveServices,importAll});
})();
