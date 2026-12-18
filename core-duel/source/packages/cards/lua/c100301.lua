--스카이블루 · 확격보
Duel.LoadScript("orika.lua")
local s,id=GetID()
function s.initial_effect(c)
	Pendulum.AddProcedure(c)
	--④ 필드에서 묘지로 보내질 경우 엑스트라 덱 대신 묘지로
	Orika.AddGraveInsteadOfExtra(c)
	--펜듈럼 ①: 이 카드를 수비 표시 특수 소환, 덱에서 "확격보" 카드 1장 묘지로
	local p1=Effect.CreateEffect(c)
	p1:SetDescription(aux.Stringid(id,0))
	p1:SetCategory(CATEGORY_SPECIAL_SUMMON+CATEGORY_TOGRAVE)
	p1:SetType(EFFECT_TYPE_IGNITION)
	p1:SetRange(LOCATION_PZONE)
	p1:SetCountLimit(1,{id,0})
	p1:SetTarget(s.psptg)
	p1:SetOperation(s.pspop)
	c:RegisterEffect(p1)
	--① 묘지의 "확격보" 몬스터 특수 소환 (효과 무효, 엔드 페이즈에 파괴) — 확정: ①②는 각각 1턴에 1번
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,1))
	e1:SetCategory(CATEGORY_SPECIAL_SUMMON)
	e1:SetType(EFFECT_TYPE_IGNITION)
	e1:SetRange(LOCATION_MZONE)
	e1:SetCountLimit(1,{id,1})
	e1:SetTarget(s.sptg)
	e1:SetOperation(s.spop)
	c:RegisterEffect(e1)
	Orika.AddAwakenedQuick(c,e1)
	--② 엑시즈 소재를 1~2개 제거: 덱에서 그 수만큼 "확격보" 몬스터 특수 소환, 레벨 조정
	local e2=Effect.CreateEffect(c)
	e2:SetDescription(aux.Stringid(id,2))
	e2:SetCategory(CATEGORY_SPECIAL_SUMMON+CATEGORY_LVCHANGE)
	e2:SetType(EFFECT_TYPE_IGNITION)
	e2:SetRange(LOCATION_MZONE)
	e2:SetCountLimit(1,{id,2})
	e2:SetCost(s.xcost)
	e2:SetTarget(s.xtg)
	e2:SetOperation(s.xop)
	c:RegisterEffect(e2)
	Orika.AddAwakenedQuick(c,e2)
	--③ 자신의 엔드 페이즈에 뒷면 표시로 제외 (확정: 몬스터 존에 있을 때만)
	local e3=Effect.CreateEffect(c)
	e3:SetDescription(aux.Stringid(id,5))
	e3:SetCategory(CATEGORY_REMOVE)
	e3:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_F)
	e3:SetCode(EVENT_PHASE+PHASE_END)
	e3:SetRange(LOCATION_MZONE)
	e3:SetCountLimit(1)
	e3:SetCondition(function(e,tp) return Duel.GetTurnPlayer()==tp end)
	e3:SetTarget(function(e,tp,eg,ep,ev,re,r,rp,chk) if chk==0 then return true end Duel.SetOperationInfo(0,CATEGORY_REMOVE,e:GetHandler(),1,0,0) end)
	e3:SetOperation(function(e) local h=e:GetHandler() if h:IsRelateToEffect(e) then Duel.Remove(h,POS_FACEDOWN,REASON_EFFECT) end end)
	c:RegisterEffect(e3)
end
function s.psptg(e,tp,eg,ep,ev,re,r,rp,chk)
	local c=e:GetHandler()
	if chk==0 then return Duel.GetLocationCount(tp,LOCATION_MZONE)>0 and c:IsCanBeSpecialSummoned(e,0,tp,false,false,POS_FACEUP_DEFENSE) end
	Duel.SetOperationInfo(0,CATEGORY_SPECIAL_SUMMON,c,1,0,0)
	Duel.SetOperationInfo(0,CATEGORY_TOGRAVE,nil,1,tp,LOCATION_DECK)
end
function s.pspop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	if not c:IsRelateToEffect(e) or Duel.SpecialSummon(c,0,tp,tp,false,false,POS_FACEUP_DEFENSE)==0 then return end
	local g=Duel.GetMatchingGroup(function(x) return x:IsSetCard(SET_HGB) and x:IsAbleToGrave() end,tp,LOCATION_DECK,0,nil)
	if #g==0 then return end
	Duel.BreakEffect()
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_TOGRAVE)
	Duel.SendtoGrave(g:Select(tp,1,1,nil),REASON_EFFECT)
end
function s.spfilter(c,e,tp) return c:IsSetCard(SET_HGB) and c:IsMonster() and c:IsCanBeSpecialSummoned(e,0,tp,false,false) end
function s.sptg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return Duel.GetLocationCount(tp,LOCATION_MZONE)>0 and Duel.IsExistingMatchingCard(s.spfilter,tp,LOCATION_GRAVE,0,1,nil,e,tp) end
	Duel.SetOperationInfo(0,CATEGORY_SPECIAL_SUMMON,nil,1,tp,LOCATION_GRAVE)
end
function s.spop(e,tp,eg,ep,ev,re,r,rp)
	if Duel.GetLocationCount(tp,LOCATION_MZONE)<=0 then return end
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_SPSUMMON)
	local tc=Duel.SelectMatchingCard(tp,aux.NecroValleyFilter(s.spfilter),tp,LOCATION_GRAVE,0,1,1,nil,e,tp):GetFirst()
	if tc and Duel.SpecialSummonStep(tc,0,tp,tp,false,false,POS_FACEUP) then
		Orika.NegateCard(e:GetHandler(),tc,RESET_EVENT+RESETS_STANDARD)
		Duel.SpecialSummonComplete()
		Orika.DestroyAtEnd(e:GetHandler(),tc,tp)
	else
		Duel.SpecialSummonComplete()
	end
end
function s.dspfilter(c,e,tp) return c:IsSetCard(SET_HGB) and c:IsMonster() and c:IsCanBeSpecialSummoned(e,0,tp,false,false) end
function s.maxsp(e,tp)
	local ft=Duel.GetLocationCount(tp,LOCATION_MZONE)
	if Duel.IsPlayerAffectedByEffect(tp,CARD_BLUEEYES_SPIRIT) then ft=math.min(ft,1) end
	return math.min(2,ft,Duel.GetMatchingGroupCount(s.dspfilter,tp,LOCATION_DECK,0,nil,e,tp))
end
function s.xcost(e,tp,eg,ep,ev,re,r,rp,chk)
	local mx=s.maxsp(e,tp)
	if chk==0 then return mx>0 and Duel.CheckRemoveOverlayCard(tp,1,0,1,REASON_COST) end
	Duel.RemoveOverlayCard(tp,1,0,1,mx,REASON_COST)
	e:SetLabel(#Duel.GetOperatedGroup())
end
function s.xtg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	Duel.SetOperationInfo(0,CATEGORY_SPECIAL_SUMMON,nil,e:GetLabel(),tp,LOCATION_DECK)
end
function s.hgbfield(c) return c:IsFaceup() and c:IsSetCard(SET_HGB) and c:HasLevel() end
function s.xop(e,tp,eg,ep,ev,re,r,rp)
	local c=e:GetHandler()
	local ct=e:GetLabel()
	if ct<=0 or Duel.GetLocationCount(tp,LOCATION_MZONE)<ct then return end
	local g=Duel.GetMatchingGroup(s.dspfilter,tp,LOCATION_DECK,0,nil,e,tp)
	if #g<ct then return end
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_SPSUMMON)
	local sg=g:Select(tp,ct,ct,nil)
	if Duel.SpecialSummon(sg,0,tp,tp,false,false,POS_FACEUP)==0 then return end
	--그 후: 이 카드의 레벨을 "확격보" 몬스터 1장의 원래 레벨만큼 올리거나, "확격보" 몬스터 1장의 레벨을 9로
	local b1=c:IsRelateToEffect(e) and c:IsFaceup() and c:HasLevel() and Duel.IsExistingMatchingCard(s.hgbfield,tp,LOCATION_MZONE,0,1,nil)
	local b2=Duel.IsExistingMatchingCard(s.hgbfield,tp,LOCATION_MZONE,0,1,nil)
	local op=Duel.SelectEffect(tp,{b1,aux.Stringid(id,3)},{b2,aux.Stringid(id,4)})
	if not op then return end
	Duel.BreakEffect()
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_LVRANK)
	local tc=Duel.SelectMatchingCard(tp,s.hgbfield,tp,LOCATION_MZONE,0,1,1,nil):GetFirst()
	if not tc then return end
	Duel.HintSelection(tc)
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE)
	e1:SetReset(RESET_EVENT+RESETS_STANDARD)
	if op==1 then
		e1:SetCode(EFFECT_UPDATE_LEVEL)
		e1:SetValue(tc:GetOriginalLevel())
		c:RegisterEffect(e1)
	else
		e1:SetCode(EFFECT_CHANGE_LEVEL)
		e1:SetValue(9)
		tc:RegisterEffect(e1)
	end
end
