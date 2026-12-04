"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDots, Camera, DownloadSimple, CloudSun, EnvelopeSimple, GearSix, Mountains, Plant, SignOut, UserPlus } from "@phosphor-icons/react/ssr";
import AppShell from "../components/v2/app-shell";
import CalendarSheet from "../components/v2/calendar/calendar-sheet";
import { Group, NavRow } from "../components/v2/settings/settings-list";
import DisplayRows from "../components/v2/settings/display-settings";
import { useCalendarValue, useGmailValue } from "../components/v2/settings/account-rows";
import { connectionWord, setPref, shownName, usePrefs, useT } from "../components/v2/settings/preferences";
import { notify } from "../components/v2/notice";
import { saveCurrentLocation, upgradeGenericLabel } from "../components/v2/weather/current-location";
import { IS_FRIENDS, THIRTY_DAYS_NAME } from "@/lib/app-edition.mjs";
import { dateLocale } from "@/lib/ui-locale.mjs";
import { SCENES } from "@/lib/ui/scenes.mjs";

/** The friends' app, where the invite code lives (docs/FRIENDS_DEPLOY.md). */
const FRIENDS_ORIGIN = "https://curlio.yongju5138.workers.dev";
import "../components/v2/settings/settings.css";
import "./profile.css";

/**
 * My page (friends' build, user request 2026-11-23 with a reference screenshot): two tabs, "내 정보" and "배지·스탬프".
 * 내 정보 = avatar, name, 30-day numbers, one-line introduction, Edit profile, then the person's own settings (theme,
 * weather location, Google connections, invite a friend, onboarding again, all settings, sign out).
 * 배지·스탬프 = one stamp per fully kept day of the 30 days, and milestone badges. Everything comes from existing APIs
 * (profile, 30 Days, weekly theme, weather); nothing is invented or shown as connected when it is not.
 */
import { badgeList, keepEarned, rememberBadges, seenBadges, topBadge, type Badge } from "./badges";
import { profileMemo, readJson, readPlace, readProfile, readProgress, readWeekTitle, rememberProfile, type AvatarStyle, type Profile, type Progress } from "./profile-data";

/** Profile image (2026-11-24): the name's first letter, a sprout, or a photo the person chose. */
function Avatar({ style, color, name, photo }: { style: AvatarStyle; color: string; name: string | null; photo: string | null }) {
  if (style === "photo" && photo) return <span className="pf-avatar pf-avatar-photo" aria-hidden="true"><img src={photo} alt="" /></span>;
  return <span className="pf-avatar" data-color={color} aria-hidden="true">{style === "sprout" || !name ? <Plant size={38} weight="fill" /> : [...name][0]}</span>;
}
const photoUrl = (p: Profile) => p.photoVersion ? `/api/profile/photo?v=${p.photoVersion}` : null;

/** A square, 256 px JPEG from the chosen picture (centre crop), small enough to keep with the profile. */
async function squarePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height), size = 256;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close?.();
  for (const quality of [0.86, 0.72, 0.6]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length < 260_000) return url;
  }
  throw new Error("too_large");
}
const COLORS: Array<{ id: string; name: string }> = [
  { id: "sage", name: "세이지" }, { id: "clay", name: "테라코타" }, { id: "sky", name: "하늘" },
  { id: "plum", name: "자두" }, { id: "sand", name: "모래" }, { id: "ink", name: "먹" },
];
const NAME_MAX = 12, BIO_MAX = 80;

const joined = (ms: number | null) => ms ? new Intl.DateTimeFormat(dateLocale(), { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" }).format(new Date(ms)) : null;

const BADGE_COPY:Record<string,[string,string]>={start:['First step','Start a round'],s3:['3-day rhythm','Keep every habit for 3 days'],s7:['One week','Keep every habit for 7 days'],s14:['Two weeks','Keep every habit for 14 days'],s21:['Three weeks','Keep every habit for 21 days'],done:['Finish line','Keep every day this round'],stamp1:['First stamp','Complete every habit in a day'],stamp7:['Seven stamps','Complete 7 full days'],stamp15:['Fifteen stamps','Complete 15 full days'],comeback:['Finding your way back','Complete the day after a miss'],weekend:['Weekend rhythm','Complete Saturday and Sunday'],half:['Halfway','Reach the middle of a round'],rate80:['80% club','Keep 80% after the first week'],note:['First reflection','Write a reflection'],note7:['Seven reflections','Write 7 reflections'],week:['Weekly concept','Choose your weekly concept'],cal:['Connected calendar','Connect Google Calendar']};
const badgeCopy=(b:Badge,t:(en:string,ko:string)=>string)=>({...b,label:t(BADGE_COPY[b.id]?.[0]??b.label,b.label),hint:t(BADGE_COPY[b.id]?.[1]??b.hint,b.hint)});

export default function ProfileScreen() {
  const [tab, setTab] = useState<"me" | "badges">("me");
  // Opens with what this tab last read (profile-data.ts), then reads again — no blank card, no late jump.
  const [memo] = useState(profileMemo);
  const [profile, setProfile] = useState<Profile | null>(memo.profile ?? null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<Progress | undefined>(memo.progress);
  const [weekTitle, setWeekTitle] = useState<string | null | undefined>(memo.weekTitle);
  const [place, setPlace] = useState<string | null | undefined>(memo.place === undefined ? undefined : memo.place?.label ?? null);
  const [placeBusy, setPlaceBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const calendarValue = useCalendarValue();
  const gmailValue = useGmailValue();
  const t = useT(); // My page follows the Settings language (2026-11-23)
  const prefs = usePrefs();

  const load = useCallback(async () => {
    setFailed(false);
    readProfile().then(setProfile).catch(() => { if (!profileMemo().profile) setFailed(true); });
    readPlace().then(async location => setPlace(location ? await upgradeGenericLabel(location) : null)).catch(() => setPlace(null));
    readWeekTitle().then(setWeekTitle).catch(() => setWeekTitle(null));
    setProgress(await readProgress());
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const choosePlace = async () => {
    if (placeBusy) return;
    setPlaceBusy(true);
    const { result, label } = await saveCurrentLocation();
    setPlaceBusy(false);
    if (result === "saved") { setPlace(label ?? null); notify(label ? `날씨 위치: ${label}` : "날씨 위치를 저장했어요"); }
    else notify(result === "denied" ? "위치 권한이 꺼져 있어요. 휴대폰 설정에서 브라우저 위치를 허용해 주세요." : "위치를 확인하지 못했어요. 다시 시도해 주세요.");
  };
  // Invite (2026-11-25, user: "let me open the invite code"): a sheet shows the link itself, with Copy and Share. The
  // personal app has no invite code (it lives on the friends' Worker), so there it opens the friends' app's own sheet.
  const [inviteOpen, setInviteOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null | undefined>(undefined);
  const invite = async () => {
    setInviteOpen(true); setInviteLink(undefined);
    try { const { link } = await readJson<{ link: string | null }>("/api/profile/invite"); setInviteLink(link); }
    catch { setInviteLink(null); }
  };
  useEffect(() => {
    if (!IS_FRIENDS || !new URLSearchParams(window.location.search).has("invite")) return;
    const timer = window.setTimeout(() => { void invite(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const copyInvite = async () => {
    if (!inviteLink) return;
    try { await navigator.clipboard.writeText(inviteLink); notify("초대 링크를 복사했어요"); setInviteOpen(false); }
    catch { notify("복사하지 못했어요. 링크를 길게 눌러 복사해 주세요."); }
  };
  const shareInvite = async () => {
    if (!inviteLink || !navigator.share) return;
    await navigator.share({ title: "30 Days", text: "30 Days에 초대할게요. 링크를 눌러 Safari나 Chrome에서 열어 주세요.", url: inviteLink }).then(() => setInviteOpen(false), () => undefined);
  };

  // Personal app: no onboarding name yet, so the header name (Settings › Name) stands in.
  const name = profile?.displayName ?? (IS_FRIENDS ? null : shownName(prefs) || null);
  const badges = keepEarned(badgeList(progress, weekTitle, calendarValue === "On"))?.map(b=>badgeCopy(b,t))??null;
  const earnedBadges = badges?.filter(b => b.on) ?? [];
  const top = badges ? topBadge(badges) : null;
  const fresh = useNewBadges(badges, added => notify(added.length === 1 ? t(`New badge · ${added[0].label} ${added[0].mark}`,`새 배지를 받았어요 · ${added[0].label} ${added[0].mark}`) : t(`${added.length} new badges`,`새 배지 ${added.length}개를 받았어요`)));
  const exp = progress?.view.experiment;
  const day = exp ? Math.max(0, Math.min(exp.totalDays, exp.dayNumber)) : null;

  return <AppShell active="settings" maxWidth={640}>
    <div className="pf-root" lang={t("en", "ko")}>
      <header className="v2-page-head"><h1 className="v2-h1">{t("Me", "내 정보")}</h1></header>
      <div className="pf-tabs" onKeyDown={e=>{const next=e.key==="ArrowRight"||e.key==="End"?"badges":e.key==="ArrowLeft"||e.key==="Home"?"me":null;if(next){e.preventDefault();setTab(next);document.getElementById(`pf-tab-${next}`)?.focus();}}} role="tablist" aria-label={t("My page views", "내 정보 보기")}>
        <button type="button" role="tab" id="pf-tab-me" tabIndex={tab==="me"?0:-1} aria-controls="pf-panel-me" aria-selected={tab === "me"} onClick={() => setTab("me")}>{t("Profile", "프로필")}</button>
        <button type="button" role="tab" id="pf-tab-badges" tabIndex={tab==="badges"?0:-1} aria-controls="pf-panel-badges" aria-selected={tab === "badges"} onClick={() => setTab("badges")}>{t("Badges & stamps", "배지·스탬프")}</button>
      </div>

      {tab === "me" ? <div role="tabpanel" id="pf-panel-me" aria-labelledby="pf-tab-me" className="pf-stack">
        <section className="pf-card pf-identity" aria-label={t("Profile", "프로필")}>
          {failed ? <div className="pf-error" role="alert"><p>{t("Couldn’t load your profile.", "프로필을 불러오지 못했어요.")}</p><button type="button" className="v2-btn" onClick={() => void load()}>{t("Try again", "다시 시도")}</button></div>
          // Loading keeps the loaded card's shape — head, bio, this week — so nothing below moves when the data lands
          // (2026-11-28, user: the rows jumped down as 이번 주 appeared and taps hit the wrong control).
          : !profile ? <div className="pf-loading" aria-busy="true" aria-label={t("Loading profile", "프로필 불러오는 중")}>
            <div className="pf-head"><span className="v2-skel pf-skel-avatar" /><span className="pf-skel-lines"><span className="v2-skel pf-skel-name" /></span></div>
            <span className="v2-skel pf-skel-stats" /><span className="pf-shelf pf-shelf-wait v2-skel" aria-hidden="true"/>
            <span className="v2-skel pf-skel-bio" />
            <WeekRow title={undefined} label={t("This week", "이번 주")} none="" />
          </div>
          : editing ? <ProfileEditor profile={profile} onCancel={() => setEditing(false)} onSaved={next => { setProfile(next); rememberProfile({ profile: next }); setEditing(false); notify(t("Profile saved", "프로필을 저장했어요")); }} />
          : <>
            {/* Edit profile: a round gear button in the card's top-right corner (2026-11-24, user choice). */}
            <button type="button" className="pf-edit" aria-label={t("Edit profile", "프로필 편집")} onClick={() => setEditing(true)}><GearSix size={18} weight="duotone" aria-hidden="true" /></button>
            <div className="pf-head">
              <span className="pf-avatar-wrap">
                <Avatar style={profile.avatarStyle ?? "initial"} color={profile.avatarColor} name={name} photo={photoUrl(profile)} />
                {top && <span className="pf-avatar-badge" data-new={fresh.has(top.id) || undefined} title={top.label} aria-label={t(`Badge: ${top.label}`, `배지: ${top.label}`)}>{top.mark}</span>}
              </span>
              <div className="pf-who">
                <span className="pf-eyebrow">{t("Your rhythm", "나의 리듬")}</span><p className="pf-name">{name ?? t("Add your name", "이름을 정해 주세요")}</p>
                {joined(profile.joinedAt) && <p className="pf-since">{t(`Since ${joined(profile.joinedAt)}`, `${joined(profile.joinedAt)}부터 함께해요`)}</p>}

              </div>
            </div>
                <dl className="pf-stats">
                  <div><dt>{t("This round", "이번 라운드")}</dt><dd>{progress === undefined ? "…" : day ? prefs.english ? <>Day <b>{day}</b></> : <><b>{day}</b>일차</> : t("Not started", "시작 전")}</dd></div>
                  <div><dt>{t("Best streak", "최장 연속")}</dt><dd>{progress ? <><b>{progress.view.summary.longestStreak}</b>{t(" d", "일")}</> : "-"}</dd></div>
                  <div><dt>{t("Kept", "달성률")}</dt><dd>{progress ? <><b>{progress.view.summary.cumulativeRate}</b>%</> : "-"}</dd></div>
                </dl>
            {/* The shelf's row is held while the 30 Days record loads, so the page below doesn't move when it arrives. */}
            {progress === undefined && <span className="pf-shelf pf-shelf-wait v2-skel" aria-hidden="true" />}
            {earnedBadges.length > 0 && <button type="button" className="pf-shelf" aria-label={t(`${earnedBadges.length} badges. Open badges`, `받은 배지 ${earnedBadges.length}개, 배지 보기`)} onClick={() => setTab("badges")}>
              {/* At most five marks (streaks and stamps first); the count says the rest (2026-11-30: more badges). */}
              {earnedBadges.slice(0, 5).map((b, i) => <span key={b.id} className="pf-shelf-mark" data-new={fresh.has(b.id) || undefined} style={{ ["--i" as string]: i }} title={b.label} aria-hidden="true">{b.mark}</span>)}
              <span className="pf-shelf-count">{earnedBadges.length}</span>
            </button>}
            {progress!==undefined&&earnedBadges.length===0&&<button type="button" className="pf-shelf pf-shelf-empty" onClick={()=>setTab("badges")}><Plant size={16}/>{t("Explore badges", "배지 살펴보기")}</button>}
            <p className="pf-bio" data-empty={profile.bio ? undefined : ""}>{profile.bio ?? t("A little about you", "나를 소개하는 한 줄")}</p>
            <WeekRow title={weekTitle} label={t("This week", "이번 주")} none={t("Not set yet", "아직 정하지 않았어요")} />
          </>}
        </section>

        <section className="pf-round-card" aria-label={t("Your current round", "진행 중인 라운드")}>
          {progress===undefined?<span className="v2-skel pf-round-skel"/>:progress&&exp?<Link href={`/projects/30days?id=${encodeURIComponent(exp.id)}`} className="pf-round-link"><span className="pf-eyebrow">{t("KEEP GOING", "이어가는 중")}</span><span className="pf-round-title">{exp.title}<ArrowRight size={18}/></span><span className="pf-round-meta v2-num">{day}/{exp.totalDays}{t(" days", "일")} · {progress.reflections}{t(" reflections", "개의 회고")}</span><span className="pf-round-meter" aria-hidden="true"><i style={{width:`${Math.max(0,Math.min(100,progress.view.summary.cumulativeRate))}%`}}/></span><span className="pf-round-rate v2-num">{progress.view.summary.cumulativeRate}%</span></Link>:<Link className="pf-round-link" href="/projects">{t("Your next small beginning", "새로운 시작을 준비해요")}<ArrowRight size={18}/></Link>}
        </section>
        <Group title={t("Display", "화면")}>
          <DisplayRows />
          <NavRow icon={CloudSun} tone="sky" label={placeBusy ? t("Finding you…", "위치 확인 중…") : t("Weather location", "날씨 위치")} value={place === undefined ? "" : place ?? t("Off", "꺼짐")} onClick={() => void choosePlace()} />
        </Group>
        <Group title={t("Connections", "연결")}>
          <NavRow icon={CalendarDots} tone="mint" label={t("Google Calendar", "Google 캘린더")} value={connectionWord(calendarValue, t)} href="/settings#calendar" />
          {prefs.mail && <NavRow icon={EnvelopeSimple} tone="butter" label="Gmail" value={connectionWord(gmailValue, t)} href="/settings#mail" />}
        </Group>
        <Group>
          <NavRow icon={UserPlus} tone="mint" label={t("Invite a friend", "친구 초대하기")} onClick={() => void invite()} />
          <NavRow icon={DownloadSimple} tone="grey" label={t("My records", "내 기록")} value={t("Backup", "백업")} href="/settings#backup" />
          <NavRow icon={GearSix} tone="grey" label={t("All settings", "전체 설정")} href="/settings" />
          <NavRow icon={Mountains} tone="sky" label={t("Photo credits", "사진 출처")} onClick={() => setCreditsOpen(true)} />
        </Group>
        {creditsOpen && <CalendarSheet label={t("Photo credits", "사진 출처")} onClose={() => setCreditsOpen(false)} className="pf-credits-sheet">
          <div className="pf-credits">
            <h2 className="pf-invite-title">{t("Photo credits", "사진 출처")}</h2>
            <ul className="pf-credits-list">
              {SCENES.map(scene => <li key={scene.file}>
                <span className="pf-credits-place">{t(scene.en, scene.ko)}</span>
                <span className="pf-credits-meta"><a href={scene.source} target="_blank" rel="noopener noreferrer">{scene.author}</a> · <a href={scene.licenseUrl} target="_blank" rel="noopener noreferrer">{scene.license}</a> · {t("cropped", "잘라서 사용")}</span>
              </li>)}
            </ul>
          </div>
        </CalendarSheet>}
        {inviteOpen && <CalendarSheet label={t("Invite a friend","친구 초대")} onClose={() => setInviteOpen(false)} className="pf-invite-sheet">
          <div className="pf-invite">
            <h2 className="pf-invite-title">{t("Invite link","친구 초대 링크")}</h2>
            {inviteLink === undefined ? <p className="pf-invite-wait" role="status">{t("Loading link…","링크를 불러오는 중…")}</p>
              : inviteLink ? <>
                <input className="v2-control pf-invite-link" readOnly value={inviteLink} aria-label={t("Invite link","초대 링크")} onFocus={event => event.currentTarget.select()} />
                <div className="pf-invite-actions">
                  <button type="button" className="v2-btn" onClick={() => void copyInvite()}>{t("Copy","복사")}</button>
                  {typeof navigator !== "undefined" && "share" in navigator
                    ? <button type="button" className="v2-btn v2-btn-primary" onClick={() => void shareInvite()}>{t("Share","공유하기")}</button>
                    : <button type="button" className="v2-btn v2-btn-primary" onClick={() => setInviteOpen(false)}>{t("Close","닫기")}</button>}
                </div>
              </>
              : !IS_FRIENDS ? <>
                <p className="pf-invite-wait">{t("Your invite link is in the friends app.","초대 링크는 친구용 30 Days 앱에 있어요.")}</p>
                <div className="pf-invite-actions">
                  <button type="button" className="v2-btn" onClick={() => setInviteOpen(false)}>{t("Close","닫기")}</button>
                  <a className="v2-btn v2-btn-primary" href={`${FRIENDS_ORIGIN}/profile?invite=1`} target="_blank" rel="noopener noreferrer">{t("Open friends app","친구용 앱에서 열기")}</a>
                </div>
              </>
              : <>
                <p className="pf-invite-wait">{t("Invites are currently closed.","지금은 초대 링크가 닫혀 있어요.")}</p>
                <div className="pf-invite-actions"><button type="button" className="v2-btn v2-btn-primary pf-invite-wide" onClick={() => setInviteOpen(false)}>{t("Close","닫기")}</button></div>
              </>}
          </div>
        </CalendarSheet>}
        <form action="/auth/logout" method="post" className="v2-st-group"><ul className="v2-st-list"><li>
          <button type="submit" className="v2-st-row" data-danger=""><span className="v2-st-tile" data-tone="grey" aria-hidden="true"><SignOut size={17} weight="duotone" /></span><span className="v2-st-label">{t("Sign out", "로그아웃")}</span></button>
        </li></ul></form>
      </div>
      : <div role="tabpanel" id="pf-panel-badges" aria-labelledby="pf-tab-badges" className="pf-stack">
        <Badges progress={progress} weekTitle={weekTitle} calendarOn={calendarValue === "On"} />
      </div>}
    </div>
  </AppShell>;
}


function ProfileEditor({ profile, onCancel, onSaved }: { profile: Profile; onCancel: () => void; onSaved: (next: Profile) => void }) {
  const t=useT();
  const [name, setName] = useState(profile.displayName ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [color, setColor] = useState(profile.avatarColor);
  const [style, setStyle] = useState<AvatarStyle>(profile.avatarStyle ?? "initial");
  const [photo, setPhoto] = useState<string | null>(null); // a newly chosen picture, not saved yet
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const displayName = name.replace(/\s+/g, " ").trim() || null;
      if (style === "photo" && !photo && !profile.photoVersion) { setError(t("Choose a photo.","사진을 골라 주세요.")); return; }
      if (style === "photo" && photo) await readJson("/api/profile/photo", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: photo }) });
      const data = await readJson<{ profile: Profile }>("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ displayName, bio: bio.trim() || null, avatarColor: color, avatarStyle: style }) });
      if (displayName) setPref("displayName", displayName); // the header shows the same name (Settings › Name)
      onSaved(data.profile);
    } catch (problem) {
      const status = (problem as { status?: number }).status;
      setError(status === 413 ? t("This photo is too large. Choose another.","사진이 너무 커요. 다른 사진을 골라 주세요.") : status === 422 ? t("Use up to 12 characters for your name and 80 for your introduction.","이름은 12자, 소개는 80자까지 쓸 수 있어요.") : t("Could not save. Try again.","저장하지 못했어요. 다시 시도해 주세요."));
    } finally { setBusy(false); }
  };
  return <form className="pf-editor" onSubmit={event => void submit(event)}>
    <div className="pf-editor-head">
      <Avatar style={style} color={color} name={name.trim() || null} photo={photo ?? photoUrl(profile)} />
      <fieldset className="pf-colors"><legend>{t("Profile color","프로필 색")}</legend>
        {COLORS.map(c => <label key={c.id} className="pf-swatch" data-color={c.id}><input type="radio" name="pf-color" value={c.id} checked={color === c.id} onChange={() => setColor(c.id)} /><span className="v2-sr-only">{t(({sage:"Sage",clay:"Clay",sky:"Sky",plum:"Plum",sand:"Sand",ink:"Ink"} as Record<string,string>)[c.id],c.name)}</span></label>)}
      </fieldset>
    </div>
    <div className="pf-field" role="group" aria-labelledby="pf-style-label">
      <span id="pf-style-label">{t("Profile image","프로필 이미지")}</span>
      <div className="pf-style">
        {([["initial", "이니셜"], ["sprout", "새싹"], ["photo", "사진"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={style === id}
          onClick={() => { if (id === "photo" && !photo && !profile.photoVersion) fileInput.current?.click(); else setStyle(id); }}>{t(id==="initial"?"Initial":id==="sprout"?"Sprout":"Photo",label)}</button>)}
      </div>
      {style === "photo" && <button type="button" className="pf-photo-pick" onClick={() => fileInput.current?.click()}><Camera size={16} aria-hidden="true" />{photo || profile.photoVersion ? t("Choose another photo","다른 사진 고르기") : t("Choose photo","사진 고르기")}</button>}
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (!file) return;
        try { setPhoto(await squarePhoto(file)); setStyle("photo"); setError(""); }
        catch { setError(t("Could not use this photo. Choose another.","이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요.")); }
      }} />
    </div>
    <label className="pf-field"><span>{t("Name","이름")}</span><input type="text" value={name} maxLength={NAME_MAX} autoComplete="nickname" enterKeyHint="next" onChange={event => setName(event.target.value)} placeholder={t("What should we call you?","어떻게 불러드릴까요?")} /></label>
    <label className="pf-field"><span>{t("Introduction","자기소개")} <small>{[...bio].length}/{BIO_MAX}</small></span><textarea value={bio} maxLength={BIO_MAX} rows={2} onChange={event => setBio(event.target.value)} placeholder={t("A line about you","한 줄로 나를 소개해 보세요")} /></label>
    {error && <p className="pf-form-error" role="alert">{error}</p>}
    <div className="pf-editor-actions">
      <button type="button" className="v2-btn" onClick={onCancel} disabled={busy}>{t("Cancel","취소")}</button>
      <button type="submit" className="v2-btn v2-btn-primary" disabled={busy} aria-busy={busy || undefined}>{busy ? t("Saving…","저장 중…") : t("Save","저장")}</button>
    </div>
  </form>;
}

/** This week's theme: the row is always there; a placeholder holds its line while the theme loads. */
function WeekRow({ title, label, none }: { title: string | null | undefined; label: string; none: string }) {
  return <p className="pf-week" data-empty={title ? undefined : ""}><span>{label}</span>{title === undefined ? <i className="v2-skel pf-skel-week" aria-hidden="true" /> : title ?? none}</p>;
}

/**
 * Badges on the profile (2026-11-28, user: "when a badge is earned, let it decorate the profile"): the highest streak badge
 * sits on the avatar's corner like a pin, and every earned badge lines up under the name as a small shelf that opens the
 * 배지 tab. A badge earned since the last visit pops in once with a short glow and a notice. "Seen" is kept on this device
 * (a convenience only: losing it just replays the pop once).
 */
function useNewBadges(badges: Badge[] | null, onNew: (fresh: Badge[]) => void) {
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const earned = badges?.filter(b => b.on).map(b => b.id).join(",") ?? null;
  useEffect(() => {
    if (!badges || earned === null) return;
    // The list only grows (badges.ts › rememberBadges), so a badge that lapses and comes back is not announced again.
    const seen = seenBadges();
    rememberBadges(earned.split(",").filter(Boolean));
    if (!seen) return; // first visit: everything already earned counts as seen, no fanfare
    const added = badges.filter(b => b.on && !seen!.includes(b.id));
    if (!added.length) return;
    const timer = window.setTimeout(() => { setFresh(new Set(added.map(b => b.id))); onNew(added); }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change in what is earned
  }, [earned]);
  return fresh;
}

function Badges({ progress, weekTitle, calendarOn }: { progress: Progress | undefined; weekTitle: string | null | undefined; calendarOn: boolean }) {
  const t=useT();
  if (progress === undefined) return <div className="pf-card" aria-busy="true"><span className="v2-skel v2-skel-card" /></div>;
  if (progress === null) return <section className="pf-card pf-empty">
    <p className="pf-empty-title">{t(`Your first ${THIRTY_DAYS_NAME} round is waiting`,`아직 ${THIRTY_DAYS_NAME}를 시작하지 않았어요`)}</p>
    <Link className="v2-btn v2-btn-primary" href="/projects/30days">{t("Start a round","시작하러 가기")}</Link>
  </section>;
  const { view } = progress;
  const cells = view.calendar;
  const stamps = cells.filter(cell => cell.rate === 100).length;
  const badges = (keepEarned(badgeList(progress, weekTitle, calendarOn)) ?? []).map(b=>badgeCopy(b,t));
  return <>
    <section className="pf-card" aria-labelledby="pf-stamps-h">
      <div className="pf-section-head"><h2 id="pf-stamps-h">{t("Stamps","스탬프")}</h2><p><b>{stamps}</b> / {view.experiment.totalDays}</p></div>
      <ol className="pf-stamps" aria-label={t("Daily stamps","날짜별 스탬프")}>
        {cells.map((cell, index) => {
          const state = cell.isFuture ? "future" : cell.rate === 100 ? "full" : cell.rate && cell.rate > 0 ? "part" : "none";
          const text = state === "full" ? t("All kept","다 지킴") : state === "part" ? t(`${cell.rate ?? 0}% kept`,`${cell.rate ?? 0}% 지킴`) : state === "future" ? t("Ahead","아직") : t("No records","기록 없음");
          return <li key={cell.date} data-state={state} data-today={cell.isToday || undefined} aria-label={`Day ${index + 1}, ${text}`}>{state === "full" ? "✓" : index + 1}</li>;
        })}
      </ol>
    </section>
    <section className="pf-card" aria-labelledby="pf-badges-h">
      <div className="pf-section-head"><h2 id="pf-badges-h">{t("Badges","배지")}</h2><p><b>{badges.filter(b => b.on).length}</b> / {badges.length}</p></div>
      <ul className="pf-badges">
        {/* Earned first, then the ones still ahead (2026-11-30: 17 badges). */}
        {[...badges].sort((x, y) => Number(y.on) - Number(x.on)).map(b => <li key={b.id} data-on={b.on || undefined}><span className="pf-badge-mark" aria-hidden="true">{b.mark}</span><b>{b.label}</b><small>{b.on ? t("Earned","받았어요") : b.hint}</small></li>)}
      </ul>
    </section>
  </>;
}
