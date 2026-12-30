# sweep.sh name json [meta] [secs]: all three maps at once
for m in eden ark snow; do rm -f s_$1_$m.*; V="$2" MP=$m timeout 58 node bx-$m.mjs ./exp/js ${4:-48} ${3:-none} s_$1_$m.jsonl > s_$1_$m.txt 2>&1 & done; wait
for m in eden ark snow; do node -e "
const r=require('fs').readFileSync('s_$1_$m.jsonl','utf8').trim().split('\n').map(JSON.parse);const h={};for(const x of r)if(x.end==='died'){const k=Math.floor(x.t/30)*30;h[k]=(h[k]||0)+1}console.log('$1 $m','won',r.filter(x=>x.end==='won').length+'/'+r.length,'deaths',JSON.stringify(h))"; awk '{h=$0;sub(/.*hp /,"",h);sub(/ almost.*/,"",h);printf "%s:%s(%s) ", $1,$4,h} END{print ""}' s_$1_$m.txt; done
