# Monir Digital Center — Supabase setup (বাংলা)

এই সংস্করণে জন্ম নিবন্ধন, অর্ডার, আয়-ব্যয় ও সেবার তথ্য Supabase Database থেকে পড়া/লেখা হয়। ব্যবসায়িক ডাটার জন্য Local Storage ব্যবহার করা হয় না; শুধু Dashboard-এর ভাষার পছন্দ Local Storage-এ থাকে।

## SQL চালানোর সঠিক ক্রম

একই Supabase Project-এর SQL Editor-এ নিচের ফাইলগুলো একে একে চালান:

1. `monir-digital-center-supabase-schema-v2.sql` — টেবিল, RLS, Permission helper ও Auth profile trigger।
2. `supabase-profile-self-service.sql` — Profile field, নিরাপদ profile update function এবং Private Avatar Storage policy।
3. `supabase-production-hardening.sql` — প্রয়োজনীয় schema compatibility, table grants, audit triggers, service permission, security hardening এবং `public_birth_application_list()` RPC।

**সতর্কতা:** প্রথম SQL-টি মূলত নতুন/খালি Project-এর জন্য লেখা। আপনার Project-এ আগে টেবিল/ডেটা তৈরি থাকলে প্রথম SQL আবার চালানোর আগে Database backup নিন এবং বর্তমান schema তুলনা করুন। আপনার বর্তমান প্রকল্পে এগুলো ইতিমধ্যে প্রয়োগ করা হয়ে থাকলে অকারণে আবার চালাবেন না।

## Main Admin ও Auth

1. Supabase Dashboard → Authentication → Users থেকে যাচাইকৃত Admin account তৈরি/যাচাই করুন।
2. Main Admin profile-এ `role = main_admin` এবং `is_active = true` আছে কি না নিশ্চিত করুন।
3. Main Admin account দিয়ে ওয়েবসাইটে Login করে Dashboard খুলুন।
4. Email confirmation, Site URL ও Redirect URL সঠিকভাবে সেট করুন। Main Admin account-এ MFA ব্যবহার করুন।
5. `service_role`/Secret Key কখনো frontend-এ রাখবেন না। `js/supabase-client.js`-এ শুধু Supabase URL ও Publishable Key থাকবে।

## পুরোনো প্রাথমিক ডেটা Import

`Monir-Digital-Center-Initial-Data-Import.json` আলাদা ফাইল; এতে ব্যক্তিগত গ্রাহক-তথ্য থাকায় এটি ওয়েবসাইট ZIP বা GitHub-এ রাখা যাবে না।

1. Main Admin দিয়ে Dashboard → Settings খুলুন।
2. `ব্যাকআপ ফিরিয়ে আনুন` নির্বাচন করে JSON ফাইলটি দিন।
3. Import শেষে Dashboard এবং Supabase Table Editor-এ রেকর্ড মিলিয়ে দেখুন।
4. Settings থেকে নতুন Supabase Backup ডাউনলোড করে নিরাপদে রাখুন।

Import UUID অনুযায়ী রেকর্ড যোগ/আপডেট করে; বিদ্যমান অন্য ব্যবসায়িক রেকর্ড মুছে ফেলে না। Import মাঝপথে ব্যর্থ হলে ফলাফল যাচাই করে তারপর একই ফাইল পুনরায় Import করুন।

## Public Birth List — অনুমোদিত ৮টি কলাম

Public website-এর তালিকা `public_birth_application_list()` RPC থেকে তথ্য নেয়। পৃষ্ঠায় ঠিক এই ৮টি কলাম দেখানো হয়:

1. ক্রম (পৃষ্ঠায় তৈরি করা সিরিয়াল নম্বর)
2. আবেদনের তারিখ
3. গ্রাহকের নাম
4. জন্ম তারিখ
5. আবেদন নম্বর
6. আবেদনের ধরন
7. এলাকা/গ্রাম
8. ডেলিভারি অবস্থা

RPC থেকে শুধু ৭টি ডাটাবেজ ফিল্ড ফেরত আসে; `ক্রম` পৃষ্ঠায় তৈরি হয়। মোবাইল নম্বর, ফি, মোট টাকা, জমার টাকা, মন্তব্য, UUID বা অন্য কোনো ব্যক্তিগত/আর্থিক কলাম প্রকাশ করা যাবে না।

## Backup / Restore

Dashboard-এর JSON export Supabase-এর ব্যবসায়িক ডাটার ব্যাকআপ হিসেবে ডাউনলোড করুন এবং Supabase-এর বাইরে নিরাপদ স্থানে রাখুন (কম্পিউটার ও আলাদা পেনড্রাইভ/নিরাপদ স্টোরেজ)। Supabase plan অনুযায়ী Database backup সুবিধা আলাদা হতে পারে। Avatar ফাইল Storage-এ থাকে; JSON ডাটাবেজ export-এ avatar ফাইলের bytes অন্তর্ভুক্ত হয় না, তাই সেগুলোর backup আলাদাভাবে বিবেচনা করুন। Restore পরীক্ষা না করে backup-কে নির্ভরযোগ্য ধরে নেবেন না।

## Deployment-এর আগে আবশ্যক পরীক্ষা

- Anonymous session দিয়ে business table-এ সরাসরি select/insert/update/delete করা যায় না।
- সাধারণ User নিজের অনুমতি ছাড়া অন্য module-এর তথ্য পড়তে বা বদলাতে পারে না।
- Main Admin-এর অনুমোদিত কাজগুলো কাজ করে।
- নতুন record save করে logout/login ও অন্য ডিভাইসে একই account দিয়ে record দেখা যায়।
- Birth, Order, Account create/edit/delete এবং bulk delivery update পরীক্ষা করা হয়েছে।
- JSON export এবং restore পরীক্ষা করা হয়েছে।
- Public Website-এ ঠিক ৮টি অনুমোদিত কলাম দেখা যায়; private/financial fields প্রকাশ পায় না।
- Service Worker Supabase Auth/REST/Storage response cache করে না।
- Desktop ও mobile-এ layout এবং font যাচাই করা হয়েছে।

**গুরুত্বপূর্ণ:** SQL চালানো, Main Admin, Auth configuration, RLS, বাস্তব browser test এবং deployment configuration যাচাই না হওয়া পর্যন্ত এটিকে Production-ready বলা যাবে না।
