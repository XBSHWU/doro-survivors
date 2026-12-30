# one.sh folder char secs
for m in eden ark snow; do rm -f o1_$1_$m.jsonl; CH=$2 MP=$m timeout 58 node bx-$m.mjs ./$1/js $3 none o1_$1_$m.jsonl >/dev/null 2>&1 & done; wait
for m in eden ark snow; do node -e "const r=require('fs').readFileSync('o1_$1_$m.jsonl','utf8').trim().split('\n').map(JSON.parse);console.log('$1 $2 $m',r.filter(x=>x.end==='won').length+'/'+r.length)"; done
