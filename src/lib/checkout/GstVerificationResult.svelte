<script lang="ts">
    import { Check, CircleAlert, CircleCheck, ShieldCheck, X } from "@lucide/svelte";
    import { cubicOut } from "svelte/easing";
    import { slide } from "svelte/transition";
    import type { GstVerification } from "../api";

    let { result }: { result: GstVerification } = $props();
    let section = $state("Registration info");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
    const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
    const checkedFormat = new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
    });
    const { registration, address, healthScore, vendorRisk, filingHistory, natureOfBusiness, eligibility } = $derived(result);
    const sections = $derived([
        "Registration info",
        ...(filingHistory ? ["Filing & compliance"] : []),
        ...([address.principalAddress, address.state, address.district, address.pincode].some(Boolean) ? ["Address & jurisdiction"] : []),
        ...(natureOfBusiness?.length ? ["Nature of business"] : []),
    ]);
    const returnTypes = $derived([...new Set([
        ...(filingHistory?.expectedReturnTypes ?? []),
        ...(filingHistory?.periods.flatMap(period => period.returns.map(entry => entry.returnType)) ?? []),
    ])]);
    const months = $derived.by(() => {
        if (!filingHistory) return [];
        const startYear = Number(filingHistory.financialYear.slice(0, 4));
        return Array.from({ length: 12 }, (_, offset) => {
            const date = new Date(Date.UTC(startYear, offset + 3, 1));
            const key = String(date.getUTCMonth() + 1).padStart(2, "0") + date.getUTCFullYear();
            return {
                label: monthFormat.format(date),
                entries: filingHistory.periods.find(period => period.returnPeriod === key)?.returns ?? [],
            };
        });
    });
    const criteria = $derived([
        { label: "GSTIN active", met: eligibility.criteria.active },
        { label: "Registered for at least 2 years", met: eligibility.criteria.registeredAtLeastTwoYears },
        { label: "Low vendor risk", met: eligibility.criteria.lowVendorRisk },
    ].filter(criterion => criterion.met !== null));
</script>

{#snippet detail(label: string, value: string | null, full = false)}
    {#if value}<div class:full><dt>{label}</dt><dd>{value}</dd></div>{/if}
{/snippet}

{#snippet score(title: string, value: number, rating: string | null, note: string, risk = false)}
    <div class="score-card" class:risk>
        <div class="dial" style:--score={value + "%"} aria-label={value + " out of 100"}>{value}</div>
        <div>
            <h3>{title}</h3>
            {#if rating}<strong>{rating}</strong>{/if}
            <small>{note || value + " out of 100"}</small>
        </div>
    </div>
{/snippet}

<div class="result" in:slide={{ duration: reducedMotion ? 0 : 340, easing: cubicOut }}>
    <div class="chips" aria-hidden="true">
        <span>Registration</span>
        {#if healthScore}<span>Health score</span>{/if}
        {#if vendorRisk}<span>Vendor risk score</span>{/if}
        {#if filingHistory}<span>Filing history</span>{/if}
    </div>

    <div class="banner" class:inactive={!registration.active} role="status">
        <div class="banner-heading">
            <div class="banner-title">
                {#if registration.active}<CircleCheck size={20}/>{:else}<CircleAlert size={20}/>{/if}
                <strong>{registration.active ? "Valid GSTIN" : "Registration inactive"}{registration.status ? " · " + registration.status : ""}</strong>
                {#if registration.taxpayerType}<span>{registration.taxpayerType}</span>{/if}
            </div>
            <small>Checked {checkedFormat.format(new Date(result.checkedAt))}{result.sandbox ? " · Sample data" : ""}{result.registrationCached ? " · Cached registration" : ""}</small>
        </div>
        {#if !registration.active}<p>Enter an active GSTIN to continue.</p>{/if}
    </div>

    {#if healthScore || vendorRisk || filingHistory}
        <div class="score-cards">
            {#if healthScore}{@render score("GST health score", healthScore.score, healthScore.rating, "")}{/if}
            {#if vendorRisk}{@render score("Vendor risk score", vendorRisk.score, vendorRisk.level, vendorRisk.recommendation?.replace(/\s*—\s*/g, ", ") ?? "", true)}{/if}
            {#if filingHistory}
                <div class="score-card">
                    {#if filingHistory.compliancePercent !== null}
                        <div class="percentage"><b>{filingHistory.compliancePercent}%</b><small>filed</small></div>
                    {/if}
                    <div>
                        <h3>Filing history</h3>
                        {#if filingHistory.totalFiled !== null}
                            <strong>{filingHistory.totalFiled}{filingHistory.totalExpected !== null ? " of " + filingHistory.totalExpected : ""} filed</strong>
                        {/if}
                        <small>FY {filingHistory.financialYear}{filingHistory.expectedReturnTypes?.length ? " · " + filingHistory.expectedReturnTypes.join(" & ") : ""}</small>
                    </div>
                </div>
            {/if}
        </div>
    {/if}

    <div class="details">
        <div class="sections" role="group" aria-label="GST result sections">
            {#each sections as name (name)}
                <button type="button" aria-pressed={section === name} onclick={() => section = name}>{name}</button>
            {/each}
        </div>
        <div class="detail-body" role="region" aria-label={section}>
            {#if section === "Registration info"}
                <dl>
                    {@render detail("GSTIN", result.gstin)}
                    {@render detail("State", address.state)}
                    {@render detail("Legal name", registration.legalName)}
                    {@render detail("Status", registration.status)}
                    {@render detail("Trade name", registration.tradeName)}
                    {@render detail("Constitution of business", registration.constitution)}
                    {@render detail("Registration date", registration.registeredOn ? dateFormat.format(new Date(registration.registeredOn)) : null)}
                    {@render detail("Taxpayer type", registration.taxpayerType)}
                    {@render detail("PAN", registration.pan)}
                </dl>
            {:else if section === "Address & jurisdiction"}
                <dl>
                    {@render detail("Principal place of business", address.principalAddress, true)}
                    {@render detail("State", address.state)}
                    {@render detail("Pincode", address.pincode)}
                    {@render detail("District", address.district)}
                </dl>
            {:else if section === "Nature of business" && natureOfBusiness}
                <h3>Nature of business activities</h3>
                <div class="chips activities">
                    {#each natureOfBusiness as activity}<span>{activity}</span>{/each}
                </div>
            {:else if section === "Filing & compliance" && filingHistory}
                <h3>Return status · FY {filingHistory.financialYear}</h3>
                {#if returnTypes.length}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard access to the horizontally scrolling results) -->
                    <div class="filing-scroll" tabindex="0" role="region" aria-label="Monthly filing records">
                        <table>
                            <thead><tr><th scope="col">Return</th>{#each months as month}<th scope="col">{month.label}</th>{/each}</tr></thead>
                            <tbody>
                                {#each returnTypes as type}
                                    <tr>
                                        <th scope="row">{type}</th>
                                        {#each months as month}
                                            {@const entry = month.entries.find(record => record.returnType === type)}
                                            {@const filed = !!entry?.filedOn || entry?.status?.trim().toLowerCase() === "filed"}
                                            {@const description = [
                                                filed ? "Filed" : "No filing confirmed",
                                                entry?.filedOn ? dateFormat.format(new Date(entry.filedOn)) : "",
                                                entry?.status && entry.status.toLowerCase() !== "filed" ? entry.status : "",
                                            ].filter(Boolean).join(" · ")}
                                            <td>
                                                <span class="filing-mark" class:filed title={description}>
                                                    {#if filed}<Check size={15} strokeWidth={2.5} aria-hidden="true"/>{:else}<span class="filing-dot" aria-hidden="true"></span>{/if}
                                                    <span class="filing-description">{description}</span>
                                                </span>
                                            </td>
                                        {/each}
                                    </tr>
                                {/each}
                            </tbody>
                        </table>
                    </div>
                    <div class="filing-legend">
                        <span><span class="filing-mark filed"><Check size={14} aria-hidden="true"/></span> Filed</span>
                        <span><span class="filing-mark"><span class="filing-dot" aria-hidden="true"></span></span> No filing confirmed</span>
                    </div>
                {:else}<p>No monthly records returned.</p>{/if}
            {/if}
        </div>
    </div>

    <div class="eligibility">
        <h3><ShieldCheck size={17}/> Comdex Verified Group · {eligibility.status === "ineligible" ? "Criteria not met" : "Eligibility pending"}</h3>
        <ul>
            {#each criteria as criterion}
                <li class:unmet={!criterion.met}>
                    {#if criterion.met}<Check size={14} aria-label="Met"/>{:else}<X size={14} aria-label="Unmet"/>{/if}
                    {criterion.label}
                </li>
            {/each}
        </ul>
        {#if eligibility.status === "undetermined"}<small>Filing timeliness is unavailable, so group eligibility is undetermined.</small>{/if}
    </div>
</div>

<style>
    .result {display:grid;gap:14px;padding-top:8px;min-width:0}
    .chips {display:flex;gap:6px;flex-wrap:wrap}
    .chips span {background:#efedff;color:#4335a3;border-radius:20px;padding:3px 9px;font-size:11px;font-weight:650}
    .banner {padding:12px 14px;border:1px solid #c4e8d6;background:#e8f8ef;color:#17573c;border-radius:13px}
    .banner.inactive {border-color:#f0d4bf;background:#fff3e9;color:#8a3c19}
    .banner-heading {display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap}
    .banner-title {display:flex;align-items:center;gap:7px 9px;flex-wrap:wrap}
    .banner-title strong {font-size:15px}
    .banner-title span {background:#fff5df;border:1px solid #f6e2b8;color:#854c1d;font-size:11px;font-weight:650;padding:2px 8px;border-radius:20px}
    .banner small {text-align:right;color:inherit;margin-left:auto}
    .banner p {margin:6px 0 0}
    .score-cards {display:flex;flex-wrap:wrap;gap:12px}
    .score-card {display:flex;flex:1 1 min(185px,100%);align-items:center;gap:12px;border:1px solid var(--border);padding:14px;border-radius:14px;min-width:0;min-height:94px}
    .score-card > div:last-child {min-width:0;overflow-wrap:anywhere}
    .score-card h3 {font-size:11px;text-transform:uppercase;letter-spacing:.045em;color:var(--muted);line-height:1.35}
    .score-card strong {display:block;margin-top:3px;font-size:16px;line-height:1.3}
    .score-card small {margin-top:2px;font-size:12px;line-height:1.4}
    .dial {--ring:#188653;position:relative;isolation:isolate;background:conic-gradient(var(--ring) var(--score),#e9edf8 0);width:50px;height:50px;border-radius:50%;display:grid;place-items:center;flex:none;font-weight:750}
    .dial::before {content:"";position:absolute;inset:5px;background:white;border-radius:inherit;z-index:-1}
    .risk .dial {--ring:#2563c9}
    .risk strong {color:#1d55aa}
    .percentage {text-align:center;background:#f1eeff;border-radius:12px;padding:6px;min-width:47px}
    .percentage b {font-size:19px;white-space:nowrap}
    .percentage small {margin-top:0}
    .details {display:grid;grid-template-columns:minmax(132px,33%) minmax(0,1fr);border:1px solid var(--border);border-radius:14px;overflow:hidden}
    .sections {display:flex;flex-direction:column;gap:4px;background:#f6f7fc;padding:9px;border-right:1px solid var(--border)}
    .sections button {border:0;border-radius:9px;padding:9px 10px;background:transparent;color:inherit;text-align:left;font-size:12px;font-weight:650;cursor:pointer}
    .sections button:hover {background:#ece9fd}
    .sections button[aria-pressed="true"] {background:var(--violet);color:white}
    .detail-body {padding:15px;min-width:0}
    dl {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;margin:0;overflow-wrap:anywhere}
    .full {grid-column:1/-1}
    dt,small {display:block;color:var(--muted);font-size:11px}
    dd {margin:1px 0 0;font-weight:650}
    h3 {font-size:14px;margin:0}
    .score-card h3,.detail-body h3,.eligibility h3 {font-family:inherit}
    .activities {margin-top:8px}
    .activities span {border-radius:8px;font-size:13px;padding:5px 9px}
    .filing-scroll {overflow-x:auto;margin:10px 0 8px;padding-bottom:4px;scrollbar-width:thin;scrollbar-color:#b4b7cc transparent}
    .filing-scroll:focus-visible {outline-offset:1px}
    table {border-collapse:separate;border-spacing:0;font-size:12px;white-space:nowrap}
    th,td {padding:3px 4px;text-align:center}
    thead th {color:var(--muted);font-weight:600}
    th:first-child {position:sticky;left:0;background:white;text-align:left;padding-left:0;padding-right:10px;z-index:1}
    .filing-mark {display:inline-grid;place-items:center;vertical-align:middle;width:25px;height:25px;border-radius:7px;background:#f0f1f7;color:#7a8094}
    .filing-mark.filed {color:#188653;background:#e8f8ef}
    .filing-dot {width:4px;height:4px;border-radius:50%;background:currentColor}
    .filing-description {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .filing-legend {display:flex;flex-wrap:wrap;gap:6px 12px;color:var(--muted);font-size:12px}
    .filing-legend > span {display:flex;align-items:center;gap:5px}
    .filing-legend .filing-mark {width:18px;height:18px;border-radius:5px}
    .eligibility {background:#f6f4ff;border:1px solid #e8e3fb;border-radius:13px;padding:12px 14px}
    .eligibility h3,.eligibility li {display:flex;align-items:center;gap:6px}
    .eligibility h3 :global(svg) {color:var(--violet);flex:none}
    .eligibility ul {display:flex;flex-wrap:wrap;gap:5px 16px;padding:0;margin:7px 0 4px;list-style:none;font-size:12px}
    .eligibility li :global(svg) {color:#188653}
    .eligibility li.unmet :global(svg) {color:#97312b}
    @media(max-width:560px) {
        .details {grid-template-columns:minmax(0,1fr)}
        .sections {flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid var(--border)}
        .sections button {flex:1 0 auto}
    }
</style>
