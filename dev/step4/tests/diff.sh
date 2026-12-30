# diff.sh level meta secs
for m in eden ark snow; do rm -f df_$1_$m.jsonl; R=$(node --input-type=module -e "const x=await import('$PWD/new/js/modes.js');console.log(JSON.stringify(x.DIFFICULTIES.find(d=>d.id==='$1').rules))") MP=$m timeout 58 node bx-$m.mjs ./new/js $3 $2 df_$1_$m.jsonl > /dev/null 2>&1 & done; wait
for m in eden ark snow; do node -e "
const r=require('fs').readFileSync('df_$1_$m.jsonl','utf8').trim().split('\n').map(JSON.parse);const h={};for(const x of r)if(x.end==='died'){const k=Math.floor(x.t/30)*30;h[k]=(h[k]||0)+1}console.log('$1/$2 $m','won',r.filter(x=>x.end==='won').length+'/'+r.length,'deaths',JSON.stringify(h))";done
