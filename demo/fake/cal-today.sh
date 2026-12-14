#!/bin/sh
# Stand-in for the calendar reader in the demo: two made-up events tomorrow, one later today.
now=$(date +%s)
day=$(( now - now % 86400 ))
printf '{"title":"Design review","start":%s000,"end":%s000,"allDay":false,"calendar":"Work","color":"#407ed6","location":"","url":""}\n' $((now+5400)) $((now+7200))
printf '{"title":"Standup","start":%s000,"end":%s000,"allDay":false,"calendar":"Work","color":"#b48ead","location":"","url":""}\n' $((day+86400+30600)) $((day+86400+31500))
printf '{"title":"Networks lab","start":%s000,"end":%s000,"allDay":false,"calendar":"Uni","color":"#ffae00","location":"","url":""}\n' $((day+86400+50400)) $((day+86400+57600))
