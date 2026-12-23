<script lang="ts">
    import ComdexLogo from "../components/ComdexLogo.svelte";
    import PlanPrice from "../components/PlanPrice.svelte";
    import GstVerificationResult from "./GstVerificationResult.svelte";
    import { plans, exclusions } from "../data/plans";
    import { readReceiptDetails, type ReceiptDetails } from "./recovery";
    import { getOffers, type PublicOffer } from "../api";
    import { orderSupportUrl } from "../data/brand";
    import { pages, publicPages } from "../data/policies";
    import {
        readAttempt,
        saveAttempt,
        forgetAttempt,
        newAttempt,
        isComplete,
        isResolved,
        isConfirmedCancellation,
        requestDigest,
        readReceiptBookings,
        saveReceiptBookings,
        type ReceiptBooking,
    } from "./recovery";
    const resultId = new URLSearchParams(location.search).get("result");
    let receipt = $state<OrderStatus>();
    let receiptDetails = $state<ReceiptDetails>();
    let accepted = $state(false);
    let offers = $state<PublicOffer[]>([]);
    let quoteError = $state("");
    let autofill = "";
    let receiptBookings = $state<ReceiptBooking[]>();
    let uncertain = $state(false);
    import { onMount } from "svelte";
    import {
        Lock,
        Check,
        ArrowLeft,
        ArrowRight,
        Trash2,
        Pencil, X, Plus, MessageCircle, ShoppingCart, ShieldCheck, LoaderCircle,
    } from "@lucide/svelte";
    import {
        days,
        times,
        getCheckoutEstimate,
        type EstimateResponse,
        getCheckoutAvailability,
        getProductCatalog,
        verifyBusiness,
        getCheckoutQuote,
        createOrder,
        cancelOrder,
        verifyPayment,
        getOrderStatus,
        openPayment,
        ApiError,
        type Availability,
        type Promotion,
        type Quote,
        type Order,
        type OrderStatus,
        type Business,
        type GstVerification,
        type CatalogProduct,
        type ProductCode,
        type Day,
        type Time,
    } from "../api";
    import {
        money,
        monthName,
        discountLabel,
        key,
        overlaps,
        occurrences,
        validGstin,
        timeNames,
    } from "./utils";
    const initialPlan = new URLSearchParams(location.search).get("plan");
    let membershipEntry = $state(initialPlan === "membership" &&
        new URLSearchParams(location.search).get("step") === "business" && !resultId);
    type PlanMode = "weekly" | "monthly" | null;
    let step = $state(1),
        mode = $state<PlanMode>(initialPlan === "daily" ? "monthly" : initialPlan === "weekly" ? "weekly" : null),
        availability = $state<Availability>(),
        month = $state(""),
        promotions = $state<Promotion[]>([]),
        membership = $state(true),
        busy = $state(false),
        error = $state(""),
        verification = $state<GstVerification>(),
        verifying = $state(false),
        verificationError = $state(""),
        quote = $state<Quote>(),
        order = $state<Order>(),
        business = $state<Business>({
            gstin: "",
            firmName: "",
            whatsapp: "",
            email: "",
        });
    let verificationRequest: AbortController | undefined;
    const validBusinessGstin = $derived(validGstin(business.gstin));
    const gstVerified = $derived(
        verification?.gstin === business.gstin && verification.registration.active,
    );
    let attempt = $state(newAttempt());
    let requestFingerprint = "";
    let cancelDialog: HTMLDialogElement;
    let quoteFingerprint = $state("");
    let catalog = $state<CatalogProduct[]>([]);
    const productDisabled = (code: ProductCode) =>
        !uncertain && catalog.some((product) => product.code === code && !product.isActive);
    const modeCode = (value: string) => value === "monthly" ? "daily_promo" : "weekly_promo";
    let status = $state<OrderStatus>(),
        paymentPhase = $state(""),
        now = $state(Date.now()),
        polling = $state(false);
    let disposed = false,
        pollTimer: ReturnType<typeof setTimeout> | undefined,
        pollStart = 0,
        statusAbort = new AbortController();
    let estimate = $state<EstimateResponse>(),
        estimating = $state(false),
        estimateError = $state(""),
        estimateRetry = $state(0);
    let estimateKey = $state(""),
        pricingUpdate = $state("");
    const selectionKey = $derived(
        JSON.stringify({ promotions, includeGroupMembership: membership }),
    );
    const currentPrice = $derived(
        quote && quoteFingerprint === fingerprint()
            ? quote
            : estimateKey === selectionKey
              ? estimate
              : undefined,
    );
    const membershipPrice = $derived(
        currentPrice?.items.find((i) => i.productCode === "group_membership"),
    );
    function promotionPrice(p: Promotion, source = currentPrice) {
        return source?.items.find(
            (i) =>
                i.productCode === p.productCode &&
                i.slots.some(
                    (slot) =>
                        slot.month === p.month &&
                        slot.time === p.time &&
                        (p.productCode === "daily_promo" ||
                            slot.day === p.day),
                ),
        );
    }
    $effect(() => {
        const selected = JSON.parse(selectionKey) as {
            promotions: Promotion[];
            includeGroupMembership: boolean;
        };
        const token = selectionKey;
        estimateRetry;
        if (step !== 1 || order || resultId) return;
        estimateError = "";
        if (!selected.promotions.length && !selected.includeGroupMembership) {
            estimate = undefined;
            estimating = false;
            return;
        }
        estimating = true;
        const abort = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await getCheckoutEstimate(
                    selected,
                    abort.signal,
                );
                if (abort.signal.aborted) return;
                estimate = result;
                estimateKey = token;
                estimating = false;
            } catch (e) {
                if (!abort.signal.aborted) {
                    estimateError =
                        e instanceof Error
                            ? e.message
                            : "Could not estimate this selection.";
                    estimating = false;
                }
            }
        }, 350);
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    });
    let draft = $state<Promotion>();
    let editing = $state("");
    let feedback = $state("");
    let editor = $state<HTMLElement>();
    let cart = $state<HTMLElement>();
    const base = (code: ProductCode) => catalog.find(p => p.code === code)?.price;
    const title = (p: Promotion) => p.productCode === "daily_promo" ? "Daily promotion" : "Weekly promotion";
    const capitalize = (day: string) => day[0].toUpperCase() + day.slice(1);
    function calendarDays(value: string) {
        const [year, number] = value.split("-").map(Number);
        return new Date(year, number, 0).getDate();
    }
    function reelCount(p: Promotion) {
        return p.productCode === "daily_promo" ? calendarDays(p.month) : p.includeFifthReel ? 5 : 4;
    }
    function schedule(p: Promotion) {
        const day = p.productCode === "daily_promo" ? "day" : capitalize(p.day);
        const period = p.productCode === "weekly_promo" && !p.includeFifthReel && occurrences(p.month,p.day) === 5
            ? "First four " + day + "s" : "Every " + day;
        return period + " at " + timeNames[p.time] + " in " + monthName(p.month);
    }
    const monthly = $derived(availability?.monthly.find(m => m.month === month));
    const months = $derived(mode === "monthly" ? availability?.monthly : mode === "weekly" ? availability?.weekly : undefined);
    const remainingCart = $derived(promotions.filter(p => key(p) !== editing));
    const proposed = $derived(draft
        ? editing ? promotions.map(p => key(p) === editing ? draft! : p) : [...promotions, draft]
        : []);
    const previewKey = $derived(draft ? JSON.stringify({
        promotions: proposed, includeGroupMembership: membership
    }) : "");
    const fifthEligible = $derived(draft?.productCode === "weekly_promo" && occurrences(draft.month, draft.day) === 5);
    let preview = $state<EstimateResponse>();
    let pricedKey = $state("");
    let previewError = $state("");
    let unavailableKeys = $state<string[]>([]);
    let fifthCharge = $state<number>();
    const priced = $derived(previewKey && previewKey === pricedKey ? preview : undefined);
    const draftPrice = $derived(draft && priced ? promotionPrice(draft, priced) : undefined);
    const bundled = $derived(priced?.items.some(i => i.productCode === "group_membership" && i.totalAmount === 0));
    $effect(() => {
        const token = previewKey;
        estimateRetry;
        previewError = "";
        pricedKey = "";
        fifthCharge = undefined;
        if (!token || step !== 1 || !draft) return;
        const selected = $state.snapshot(draft);
        const request = { promotions: $state.snapshot(proposed), includeGroupMembership: membership };
        const abort = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await getCheckoutEstimate(request, abort.signal);
                if (abort.signal.aborted) return;
                const item = promotionPrice(selected, result);
                if (!item) throw Error("Promotion price unavailable.");
                preview = result;
                pricedKey = token;
                if (selected.productCode === "weekly_promo" && occurrences(selected.month, selected.day) === 5) {
                    if (selected.includeFifthReel) fifthCharge = item.surchargeAmount;
                    else {
                        request.promotions = request.promotions.map(p => key(p) === key(selected)
                            ? {...selected, includeFifthReel: true} : p);
                        const extra = await getCheckoutEstimate(request, abort.signal).catch(() => undefined);
                        if (!abort.signal.aborted && extra) fifthCharge = promotionPrice(selected, extra)?.surchargeAmount;
                    }
                }
            } catch (e) {
                if (abort.signal.aborted) return;
                if (e instanceof ApiError && e.code === "SLOT_UNAVAILABLE") {
                    // A cart conflict may concern an earlier purchase. Only mark a
                    // schedule booked when the backend rejects it on its own.
                    let unavailable = request.promotions.length === 1;
                    if (!unavailable) {
                        try {
                            await getCheckoutEstimate({promotions:[selected], includeGroupMembership:false}, abort.signal);
                        } catch (reason) {
                            unavailable = reason instanceof ApiError && reason.code === "SLOT_UNAVAILABLE";
                        }
                    }
                    if (abort.signal.aborted) return;
                    if (unavailable) {
                        unavailableKeys = [...unavailableKeys, key(selected)];
                        draft = undefined;
                        feedback = "That time is already booked. Choose another publishing time.";
                        return;
                    }
                }
                previewError = e instanceof Error ? e.message : "Could not estimate promotion.";
            }
        }, 250);
        return () => { clearTimeout(timer); abort.abort(); };
    });

    function resetDraft(message = "") {
        draft = undefined;
        editing = "";
        feedback = message;
    }
    function choose(value: PlanMode, item?: Promotion) {
        mode = value;
        if (!value) {
            resetDraft();
            month = "";
            return;
        }
        draft = item ? $state.snapshot(item) : undefined;
        if (item) editing = key(item);
        feedback = "";
        month = item?.month ?? months?.find(available)?.month ?? "";
        if (item) editor?.scrollIntoView({block:"start"});
    }
    function commit() {
        if (!draft || !draftPrice || !priced) return;
        promotions = $state.snapshot(proposed);
        quote = undefined;
        estimate = priced;
        estimateKey = selectionKey;
        const message = editing ? "Promotion updated" : "Promotion added to cart";
        resetDraft();
        if (!months?.some(m => m.month === month && available(m))) choose(mode);
        feedback = message;
    }
    function remove(p: Promotion) {
        promotions = promotions.filter(other => key(other) !== key(p));
        if (editing === key(p)) resetDraft();
        if (!month) choose(mode);
        feedback = "Promotion removed";
    }
    const canContinue = $derived(!draft && !editing && !busy && !estimating && !estimateError && currentPrice && availability && (promotions.length || membership));
    const planContinueHint = $derived.by(() => {
        if (canContinue) return "";
        if (!availability) return busy ? "Loading schedules…" : "Retry schedules";
        if (draft) return editing ? "Save or discard changes" : "Add or discard slot";
        if (editing) return "Select a slot";
        if (!promotions.length && !membership) return "Choose a plan";
        if (estimateError) return "Retry estimate";
        return "Checking price…";
    });
    const businessContinueHint = $derived.by(() => {
        if (busy) return "Checking price…";
        if (verifying) return "Verifying GSTIN…";
        if (verification && !gstVerified) return "Enter an active GSTIN";
        if (quoteError) return "Use another GSTIN";
        if (!validBusinessGstin) return "Enter a valid GSTIN";
        if (verificationError) return "Retry GSTIN verification";
        return gstVerified ? "" : "Verify GSTIN";
    });
    $effect(() => {
        if (!membershipEntry) return;
        if (step !== 1 || uncertain || !membership || error || estimateError) {
            membershipEntry = false;
        } else if (canContinue) {
            membershipEntry = false;
            proceed();
        }
    });
    function proceed() {
        if (!canContinue) return;
        resetDraft();
        step = 2;
        error = "";
    }

    const weekly = $derived(
        availability?.weekly.find((m) => m.month === month),
    );
    const titles = ["Plan & slots", "Business info", "Review", "Pay"];
    const confirmed = $derived(!!quote && quoteFingerprint === fingerprint());
    const owned = $derived(confirmed && membership && !membershipPrice);
    const count = $derived(promotions.length + Number(membership && !owned));
    const total = $derived(!count ? money(0) : currentPrice ? money(currentPrice.totalAmount) : "—");
    const planOffer = $derived(offers.find(o => mode && o.productCode === modeCode(mode)));
    const promotionDiscount = $derived.by(() => {
        const items = currentPrice?.items.filter(i => i.productCode !== "group_membership") ?? [];
        const rule = items[0]?.discount;
        return rule?.type === "percentage" && items.every(i => i.discountAmount > 0 &&
            i.discount?.type === rule.type && i.discount.value === rule.value) ? rule : null;
    });
    const reviewGroups = $derived.by(() => {
        const groups = new Map<string, Promotion[]>();
        for (const p of promotions) {
            const id = p.productCode + p.month;
            if (!groups.has(id)) groups.set(id, []);
            groups.get(id)!.push(p);
        }
        return [...groups.values()];
    });
    const groupOffer = $derived(offers.find(o => o.productCode === "group_membership"));
    $effect(() => {
        if (step !== 3) accepted = false;
        window.scrollTo({top:0,behavior:"instant"});
    });
    function available(m: Availability["weekly"][number] | Availability["monthly"][number]) {
        const reserved = remainingCart.filter(p => p.month === m.month);
        if ("availableTimes" in m) return m.availableTimes.filter(time => !reserved.some(p => p.time === time)).length;
        return Math.max(0, m.availableCount - reserved.reduce((n,p) => n + (p.productCode === "daily_promo" ? 7 : 1), 0));
    }
    function fifthDate(p: Extract<Promotion,{productCode:"weekly_promo"}>) {
        const first = new Date(p.month + "T12:00:00");
        first.setDate(29 + (days.indexOf(p.day) + 8 - first.getDay()) % 7);
        return first.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
    }
    const payload = () => ({
        gstin: business.gstin,
        promotions: $state.snapshot(promotions),
        includeGroupMembership: membership,
    });
    function fingerprint() {
        return JSON.stringify(payload());
    }
    const remaining = $derived(
        order
            ? Math.max(0, Math.ceil((Date.parse(order.expiresAt) - now) / 1000))
            : 0,
    );
    const successful = $derived(
        status?.requiresReview !== true &&
            status?.status === "paid" &&
            status.paymentStatus === "captured",
    );
    const unpaidReservation = $derived(
        status?.status === "pending" &&
            !status.requiresReview &&
            (status.paymentStatus === "pending" || status.paymentStatus === "failed") &&
            !!status.checkout?.razorpayOrderId &&
            !attempt.awaitingPaymentConfirmation,
    );
    const resumable = $derived(
        unpaidReservation && remaining > 0 && !attempt.cancellationRequested,
    );
    const cancellable = $derived(
        unpaidReservation && !!attempt.cancellationToken &&
            attempt.orderId === order?.orderId,
    );
    function persist() {
        if (order) {
            attempt = {
                ...attempt,
                orderId: order.orderId,
                expiresAt: order.expiresAt,
            };
            saveAttempt(attempt);
        }
    }

    async function recover() {
        busy = true;
        error = "";
        try {
            const saved = readAttempt();
            const id = resultId || saved?.orderId;
            if (!id) {
                if (saved) {
                    attempt = saved;
                    uncertain = true;
                    error =
                        "An earlier order request was interrupted. Re-enter the same selections and business details to retry safely.";
                }
                await load();
                return;
            }
            step = 4;
            paymentPhase = "Checking order status…";
            const current = await getOrderStatus(id, statusAbort.signal);
            if (disposed) return;
            if (current.orderId !== id) throw Error();
            receiptBookings = readReceiptBookings(id);
            receiptDetails = readReceiptDetails(id);
            if (saved?.orderId === id) attempt = saved;
            if (resultId) {
                if (saved?.orderId === id && !saved.cancellationRequested && isResolved(current))
                    forgetAttempt(saved.checkoutId);
                receipt = current;
                return;
            }
            if (attempt.cancellationRequested && isConfirmedCancellation(current)) {
                await restart();
                return;
            }
            if (isComplete(current)) {
                forgetAttempt(attempt.checkoutId);
                receipt = current;
                return;
            }
            if (!attempt.cancellationRequested && isResolved(current)) {
                forgetAttempt(attempt.checkoutId);
                step = 1;
                paymentPhase = "";
                await load();
                return;
            }
            order = current.checkout ?? {
                orderId: id,
                razorpayOrderId: "",
                amount: current.totalAmount,
                currency: current.currency,
                keyId: "",
                expiresAt: current.expiresAt,
            };
            pollStart = Date.now();
            applyStatus(current);
        } catch {
            if (!disposed) {
                step = 4;
                paymentPhase = "Order recovery unavailable";
                error =
                    "Unable to check the previous payment. Retry before starting another booking.";
            }
        } finally {
            busy = false;
        }
    }
    async function load() {
        busy = true;
        try {
            availability = await getCheckoutAvailability();
            unavailableKeys = [];
            choose(mode);
        } catch (e) {
            error =
                e instanceof Error ? e.message : "Could not load availability.";
        } finally {
            busy = false;
        }
    }
    onMount(() => {
        void recover();
        const catalogAbort = new AbortController();
        void getOffers(catalogAbort.signal).then(data => offers = data).catch(() => {});
        void getProductCatalog(catalogAbort.signal).then((products) => {
            if (disposed || !Array.isArray(products)) return;
            catalog = products;
            if (!order && !uncertain && productDisabled("group_membership")) membership = false;
        }).catch(() => {});
        // A restored document may still contain an old cart or a running payment callback.
        function restored(event: PageTransitionEvent) {
            if (event.persisted) location.reload();
        }
        window.addEventListener("pageshow", restored);
        const clock = setInterval(() => (now = Date.now()), 1000);
        return () => {
            disposed = true;
            window.removeEventListener("pageshow", restored);
            clearInterval(clock);
            clearTimeout(pollTimer);
            verificationRequest?.abort();
            statusAbort.abort();
            catalogAbort.abort();
        };
    });
    $effect(() => {
        const current = fingerprint();
        const stage = step;
        quoteError = "";
        if (order || stage >= 3) return;
        quote = undefined;
        quoteFingerprint = "";
        if (!gstVerified || (!promotions.length && !membership))
            return;
        const abort = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await getCheckoutQuote(payload(), abort.signal);
                if (!abort.signal.aborted && current === fingerprint()) {
                    quote = result;
                    quoteFingerprint = current;
                }
            } catch (e) {
                if (!abort.signal.aborted && e instanceof ApiError && e.code === "MEMBERSHIP_ALREADY_OWNED")
                    quoteError = e.message;
            }
        }, 500);
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    });
    function weeklyBooked(day: Day, time: Time) {
        const bookings = weekly?.bookedSlots.filter((slot) => slot.day === day) ?? [];
        if (weekly?.availableCount === 0 || bookings.some((slot) => slot.time === time)) return true;
        // Weekly entries can omit the time. Monthly availability identifies columns that are free on every weekday.
        const availableTimes = availability?.monthly.find((entry) => entry.month === month)?.availableTimes ?? [];
        return !availableTimes.includes(time) && bookings.length >= times.length - availableTimes.length;
    }
    function needsCheck(day: Day, time: Time) {
        return !monthly?.availableTimes.includes(time) &&
            weekly?.bookedSlots.some(s => s.day === day && !s.time);
    }
    const quickFill = import.meta.env.DEV ? () => {
        gstChanged("27AAAAA0000A1Z2");
        Object.assign(business, {
            firmName: verification?.registration.firmName || "Demo Steel Traders",
            contactPerson: "Asha Rao",
            whatsapp: "9876543210",
            email: "checkout@example.com",
            productsDealtIn: "TMT bars, wire rod",
        });
    } : undefined;
    function gstChanged(value: string) {
        const gstin = value.trim().toUpperCase();
        if (gstin === business.gstin) return;
        if (business.firmName === autofill) business.firmName = "";
        autofill = "";
        business.gstin = gstin;
        error = "";
        verificationRequest?.abort();
        verifying = false;
        verification = undefined;
        verificationError = "";
    }
    async function verifyGstin() {
        if (!validBusinessGstin || verifying || verification || busy) return;
        const gstin = business.gstin;
        const request = new AbortController();
        verificationRequest = request;
        verificationError = "";
        error = "";
        verifying = true;
        try {
            const result = await verifyBusiness(gstin, request.signal);
            if (request.signal.aborted || gstin !== business.gstin) return;
            if (result?.gstin !== gstin || typeof result.registration?.active !== "boolean")
                throw new Error("Unexpected verification response");

            verification = result;
            if (result.registration.active && result.registration.firmName) {
                autofill = result.registration.firmName;
                business.firmName = autofill;
            }
        } catch (e) {
            if (request.signal.aborted) return;
            if (e instanceof ApiError && e.status === 404)
                verificationError = "We couldn’t find this GSTIN in the registration records. Check the number and try again.";
            else if (e instanceof ApiError && (e.status === 400 || e.status === 422))
                verificationError = "Enter a valid GSTIN and try again.";
            else if (e instanceof ApiError && e.status === 429)
                verificationError = "Too many verification requests. Wait a minute and try again.";
            else
                verificationError = "GST verification is temporarily unavailable. Please try again.";
        } finally {
            if (verificationRequest === request) {
                verificationRequest = undefined;
                verifying = false;
            }
        }
    }
    async function review(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        error = "";
        if (!gstVerified || quoteError) {
            error = quoteError || "Verify an active GSTIN before reviewing your order.";
            return;
        }
        busy = true;
        const current = fingerprint();
        try {
            const result =
                quote && quoteFingerprint === current
                    ? quote
                    : await getCheckoutQuote(payload());
            if (!gstVerified || current !== fingerprint()) return;
            pricingUpdate =
                estimate &&
                estimateKey === selectionKey &&
                estimate.totalAmount !== result.totalAmount
                    ? "GSTIN eligibility updated your total from " +
                      money(estimate.totalAmount) +
                      " to " +
                      money(result.totalAmount) +
                      "."
                    : "";
            quote = result;
            quoteFingerprint = current;
            if (requestFingerprint !== current && !uncertain) {
                attempt = newAttempt();
                requestFingerprint = current;
            }
            step = 3;
        } catch (e) {
            await handleError(e);
        } finally {
            busy = false;
        }
    }
    async function handleError(e: unknown) {
        error = e instanceof Error ? e.message : "Please try again.";
        if (e instanceof ApiError && (e.status === 409 || e.status === 410)) {
            quote = undefined;
            if (!uncertain) attempt = newAttempt();
            requestFingerprint = "";
            if (e.code === "MEMBERSHIP_ALREADY_OWNED") {
                step = 2;
                return;
            }
            try {
                availability = await getCheckoutAvailability();
                unavailableKeys = [];
            } catch {}
            estimateRetry++;
            step = 1;
        }
    }
    function statusTitle(result: OrderStatus) {
        if (result.requiresReview) return "Payment requires review";
        if (isComplete(result)) return "Booking successful";
        if (result.paymentStatus === "captured") return "Payment captured";
        if (result.paymentStatus === "authorized") return "Payment authorized";
        if (result.paymentStatus === "refunded") return "Payment refunded";
        if (result.status === "cancelled") return "Booking cancelled or expired";
        if (result.paymentStatus === "failed") return "Payment not completed";
        return attempt.awaitingPaymentConfirmation || result.status === "paid"
            ? "Awaiting payment confirmation"
            : "Payment pending";
    }
    function applyStatus(result: OrderStatus) {
        if (!order || result.orderId !== order.orderId) throw Error();
        status = result;
        if (attempt.awaitingPaymentConfirmation && result.paymentStatus === "failed") {
            attempt.awaitingPaymentConfirmation = false;
            persist();
        }
        if (!attempt.cancellationRequested && isResolved(result)) forgetAttempt(attempt.checkoutId);
        if (isComplete(result)) {
            forgetAttempt(attempt.checkoutId);
            clearTimeout(pollTimer);
            // Replace the active document so its cart, quote and payment state cannot be revisited.
            location.replace(
                "/checkout?result=" + encodeURIComponent(result.orderId),
            );
            return;
        }
        order = result.checkout ?? { ...order, expiresAt: result.expiresAt };
        paymentPhase = statusTitle(result);
        if (
            !attempt.cancellationRequested &&
            !result.requiresReview &&
            !isResolved(result) &&
            Date.now() - pollStart < 90000
        )
            pollTimer = setTimeout(() => void refreshStatus(), 2500);
    }
    async function refreshStatus(start = false, afterCancellationConflict = false) {
        if (!order || disposed || polling) return;
        clearTimeout(pollTimer);
        if (start) pollStart = Date.now();
        polling = true;
        try {
            const result = await getOrderStatus(
                order.orderId,
                statusAbort.signal,
            );
            if (disposed) return;
            if (!afterCancellationConflict && attempt.cancellationRequested &&
                result?.orderId === order.orderId && isConfirmedCancellation(result)) {
                await restart();
            } else {
                applyStatus(result);
            }
        } catch {
            if (!attempt.cancellationRequested) status = undefined;
            if (!disposed && !afterCancellationConflict)
                error =
                    "Unable to confirm payment status. Refresh status before attempting payment again.";
        } finally {
            polling = false;
        }
    }
    async function pay() {
        if (busy || polling) return;
        busy = true;
        error = "";
        try {
            if (order) {
                await refreshStatus(true);
                if (!resumable) return;
                order = status!.checkout!;
            } else {
                if (!accepted || !quote || quoteFingerprint !== fingerprint()) {
                    error = "Review your updated quotation before paying.";
                    return;
                }
                const request = {
                    ...payload(),
                    expectedTotalAmount: quote.totalAmount,
                    firmName: business.firmName,
                    whatsapp: business.whatsapp,
                    email: business.email,
                    contactPerson: business.contactPerson?.trim() || undefined,
                    productsDealtIn: business.productsDealtIn?.trim() || undefined,
                };
                const bookings = quote.items.flatMap(({ productCode, includeFifthReel, slots }) =>
                    slots.length ? [{ ...slots[0], productCode, includeFifthReel }] : [],
                );
                const digest = await requestDigest(JSON.stringify(request));
                const saved = readAttempt();
                if (saved?.orderId) {
                    location.reload();
                    return;
                }
                if (saved && saved.digest !== digest) {
                    error =
                        "A previous order request is unresolved. Retry with the original details or contact COMDEX before starting a different order.";
                    return;
                }
                attempt = { ...(saved ?? attempt), digest };
                saveAttempt(attempt);
                uncertain = true;
                try {
                    order = await createOrder({
                        ...request,
                        checkoutId: attempt.checkoutId,
                        cancellationToken: attempt.cancellationToken,
                    });
                } catch (e) {
                    if (
                        !saved &&
                        e instanceof ApiError &&
                        [400, 409, 410, 422].includes(e.status)
                    ) {
                        forgetAttempt(attempt.checkoutId);
                        uncertain = false;
                    }
                    throw e;
                }
                receiptBookings = bookings;
                receiptDetails = { firmName: business.firmName, membership: quote.items.some(i => i.productCode === "group_membership") };
                saveReceiptBookings(order.orderId, bookings, receiptDetails);
                persist();
                uncertain = false;
            }
            step = 4;
            paymentPhase = "Payment checkout open";
            clearTimeout(pollTimer);
            const result = await openPayment(order, business);
            if (disposed) return;
            paymentPhase = "Verifying payment…";
            if (result) {
                attempt.awaitingPaymentConfirmation = true;
                persist();
                try {
                    await verifyPayment({ orderId: order.orderId, ...result });
                } catch {
                    error =
                        "Payment verification is delayed. Checking order status; do not pay again.";
                }
            }
            await refreshStatus(true);
        } catch (e) {
            if (order) {
                step = 4;
                error = "Payment could not open.";
                await refreshStatus(true);
            } else await handleError(e);
        } finally {
            busy = false;
        }
    }
    function back() {
        error = "";
        step--;
        quote = undefined;
    }
    async function restart() {
        clearTimeout(pollTimer);
        forgetAttempt(attempt.checkoutId);
        order = undefined;
        receiptBookings = undefined;
        status = undefined;
        error = "";
        paymentPhase = "";
        uncertain = false;
        promotions = [];
        resetDraft();
        membership = !productDisabled("group_membership");
        receiptDetails = undefined;
        accepted = false;
        quote = undefined;
        quoteFingerprint = "";
        requestFingerprint = "";
        pricingUpdate = "";
        estimate = undefined;
        estimateKey = "";
        availability = undefined;
        attempt = newAttempt();
        step = 1;
        await load();
    }
    async function cancelPendingOrder() {
        if (!order || !attempt.cancellationToken || !cancellable || busy || polling) return;
        const id = order.orderId;
        busy = true;
        error = "";
        cancelDialog.close();
        clearTimeout(pollTimer);
        try {
            attempt.cancellationRequested = true;
            persist();
            const result = await cancelOrder(id, attempt.cancellationToken);
            if (disposed) return;
            if (isConfirmedCancellation(result)) {
                await restart();
            } else {
                applyStatus(result);
                error = "Cancellation could not be confirmed. Check the payment status before starting another order.";
            }
        } catch (e) {
            if (disposed) return;
            if (e instanceof ApiError && e.status === 409) {
                error = "Cancellation could not be confirmed because the payment state is unresolved. Check the latest status or retry cancellation if available.";
                await refreshStatus(false, true);
            } else if (e instanceof ApiError && e.status === 403) {
                error = "Customer cancellation is unavailable for this order. Refresh the payment status.";
            } else {
                error = "Cancellation could not be confirmed. Refresh the payment status or try cancelling again.";
            }
        } finally {
            busy = false;
        }
    }
</script>


{#snippet whatsappSupport(orderId: string)}
    <a class="whatsapp-support" href={orderSupportUrl(orderId)} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={17} aria-hidden="true" /> Get help on WhatsApp
    </a>
{/snippet}

{#snippet bookedSlots(confirmed: boolean)}
    {#if receiptBookings?.length}
        <section class="receipt-slots" aria-label={confirmed ? "Booked slots" : "Reserved slots"}>
            <h3>{confirmed ? "Booked slots" : "Reserved slots"}</h3>
            <ul>
                {#each receiptBookings as slot}
                    <li>
                        <strong>{monthName(slot.month)} · {timeNames[slot.time]} IST</strong>
                        <span>
                            {#if slot.productCode === "daily_promo"}
                                Daily promotion · Every day · {calendarDays(slot.month)} reels
                            {:else}
                                Weekly promotion · {slot.day[0].toUpperCase() + slot.day.slice(1)}s · {slot.includeFifthReel ? "5 reels" : "4 reels"}
                            {/if}
                        </span>
                    </li>
                {/each}
            </ul>
        </section>
    {:else if receiptBookings && !receiptDetails}
        <p>No promotional reels in this order.</p>
    {:else if confirmed && !receiptBookings}
        <p>Contact COMDEX with your order ID for slot details.</p>
    {/if}
{/snippet}

<svelte:head><title>COMDEX | Checkout</title></svelte:head>

{#snippet price(item: Quote["items"][number] | undefined)}
    <strong class="cost">
        {#if item}
            {#if item.discountAmount}<s>{money(item.unitPrice + item.surchargeAmount)}</s>{/if}
            {item.totalAmount ? money(item.totalAmount) : "Free"}
        {:else}…{/if}
    </strong>
{/snippet}

{#snippet savings(item: Quote["items"][number] | undefined)}
    {#if item?.discountAmount}
        <small class="green">{item.discount ? discountLabel(item.discount) + " off · " : ""}Save {money(item.discountAmount)}</small>
    {/if}
{/snippet}

{#snippet next(compact = false)}
    {#if step === 1}
        <button class="primary" class:pending={!!draft} disabled={!canContinue} onclick={proceed}>
            {#if planContinueHint}
                {planContinueHint}
            {:else}
                {compact ? "Continue" : "Continue to business info"} <ArrowRight size={16}/>
            {/if}
        </button>
    {:else if step === 2}
        <button class="primary" type="submit" form="business" disabled={!!businessContinueHint}>
            {#if businessContinueHint}{businessContinueHint}
            {:else}Review order <ArrowRight size={16}/>{/if}
        </button>
    {:else if step === 3 && quote}
        <button class="primary" disabled={!accepted || busy || !confirmed} onclick={pay}>
            {#if !accepted}Tick the terms box
            {:else}
                {busy ? "Preparing payment…" : "Pay " + money(quote.totalAmount)}
                <img class="gateway" src="/razorpay-logo.svg" alt="Razorpay"/>
            {/if}
        </button>
    {/if}
{/snippet}

{#snippet summary()}
    <aside class="panel cart" bind:this={cart} aria-label="Your order" aria-busy={estimating}>
        <div class="row"><h2>Your order</h2><span class="tag">{count} {count === 1 ? "item" : "items"}</span></div>
        <div class="items">
            {#each promotions as p (key(p))}
                {@const item = promotionPrice(p)}
                <article>
                    <div class="row"><strong>{title(p)}</strong>{@render price(item)}</div>
                    <p>{schedule(p)} · {reelCount(p)} reels</p>
                    {#if p.productCode === "weekly_promo" && p.includeFifthReel}
                        <small>Fifth reel · {fifthDate(p)} {item ? "+" + money(item.surchargeAmount) : ""}</small>
                    {/if}
                    {@render savings(item)}
                    {#if step === 1}
                        <button class="link" onclick={() => choose(p.productCode === "daily_promo" ? "monthly" : "weekly",p)}><Pencil size={13}/> Edit</button>
                        <button class="link remove" onclick={() => remove(p)}><Trash2 size={13}/> Remove</button>
                    {/if}
                </article>
            {/each}
            {#if membership && !owned}
                <article>
                    <div class="row"><strong>Lifetime WhatsApp group</strong>{@render price(membershipPrice)}</div>
                    <p>{membershipPrice?.totalAmount === 0 && promotions.length ? "Included with promotion" : "One-time payment"} · Entry after GST check</p>
                    {@render savings(membershipPrice)}
                    {#if step === 1}<button class="link remove" onclick={() => { membership = false; feedback = "Membership removed"; }}><Trash2 size={13}/> Remove</button>{/if}
                </article>
            {:else if owned}<p class="green">Membership already owned · No charge</p>{/if}
            {#if !count}<p>Choose a schedule or add membership.</p>{/if}
        </div>
        {#if step >= 2 && gstVerified && verification}
            <div class="gst-cart-status">
                <ShieldCheck size={16}/>
                <span>{verification.sandbox ? "Sample GST check passed" : "GST check passed"}{verification.vendorRisk?.level ? " · " + verification.vendorRisk.level : ""}</span>
            </div>
        {/if}
        <div class="row subtotal">Subtotal <b>{currentPrice ? money(currentPrice.subtotalAmount) : count ? "—" : money(0)}</b></div>
        {#if currentPrice?.discountAmount}
            <div class="row green">{confirmed ? "Confirmed" : "Estimated"} savings
                <b>−{money(currentPrice.discountAmount)}</b>
            </div>
        {/if}
        <div class="row payable" aria-live="polite">{confirmed ? "Total" : "Estimated total"}
            {#key total}<b>{total}</b>{/key}
        </div>
        {#if estimateError && step === 1}<p role="alert">{estimateError}</p><button onclick={() => estimateRetry++}>Retry estimate</button>{/if}
        {#if draft}
            <div class="draft-note">
                <strong>{editing ? "Proposed change" : "Not yet added"}</strong>
                <p>{schedule(draft)}</p>
                {#if priced}<p>New estimated total · {money(priced.totalAmount)}</p>{/if}
                <button class="link" onclick={() => resetDraft("Changes discarded")}>Discard changes</button>
            </div>
        {:else if editing}<p>Select a schedule or cancel the edit to continue.</p>{/if}
        {@render next()}
        <small class="center">{step === 3 && !accepted ? "Accept the terms to pay with Razorpay." : "Secure payment via Razorpay · UPI, cards & netbanking"}</small>
    </aside>
    <div class="dock" class:withBack={step > 1}>
        {#if step > 1}
            <button class="back" aria-label="Back" disabled={busy} onclick={back}>
                <ArrowLeft size={18}/> <span>Back</span>
            </button>
        {/if}
        <button class="link" onclick={() => cart?.scrollIntoView({block:"start"})}>
            {#if step === 1}<ShoppingCart size={16}/>{/if}
            {#if draft}
                {editing ? "After edit" : "After add"} <b>{priced ? money(priced.totalAmount) : "…"}</b>
            {:else}
                {confirmed ? "Total" : "Est."} <b>{total}</b>
            {/if}
        </button>
        {@render next(true)}
    </div>
{/snippet}

{#snippet timeline()}
    <section class="panel timeline">
        <div><strong>1. We call you</strong><p>Within 24 hours for your logo, photos and offer details.</p></div>
        <div><strong>2. You approve</strong><p>Preview on WhatsApp with one round of changes per reel.</p></div>
        <div><strong>3. Reel goes live</strong><p>At your booked time. Views are estimates and aren’t guaranteed.</p></div>
    </section>
{/snippet}

<div class="checkout-app">
  <div class="checkout-container">
    <div class="checkout-content">
    <header class="panel">
        <a href="/" aria-label="COMDEX home"><ComdexLogo lightSurface/></a>
        <ol>
            {#each titles as name,i}
                {@const done = step > i+1 || (i === 3 && (successful || (receipt && isComplete(receipt))))}
                <li class:done class:active={step === i+1} aria-current={step === i+1 ? "step" : undefined}>
                    <span>{#if done}<Check size={15}/>{:else}{i+1}{/if}</span>{name}
                </li>
            {/each}
        </ol>
        <div class="progress" class:saved={step !== 4 && !!currentPrice?.discountAmount}>
            {#if step !== 4 && promotionDiscount}
                <div class="discount-circle">{discountLabel(promotionDiscount)}</div>
            {:else if step === 1 && !currentPrice?.discountAmount && planOffer?.type === "percentage"}
                <div class="discount-circle">{discountLabel(planOffer)}</div>
            {/if}
            <div>
                {#if step === 4}<strong>{successful || (receipt && isComplete(receipt)) ? "Booking confirmed" : "Payment status"}</strong>
                {:else if currentPrice?.discountAmount}
                    <strong>{promotionDiscount ? discountLabel(promotionDiscount) + " OFF unlocked!" : "Offer applied"}</strong>
                    <small>{money(currentPrice.discountAmount)} {confirmed ? "saved" : "estimated savings"}</small>
                {:else if step === 1 && planOffer}
                    <strong>{discountLabel(planOffer)} off eligible</strong>
                    <small>Offer depends on selection</small>
                {:else}<strong>{titles[step-1]}</strong><small>COMDEX checkout</small>{/if}
            </div>
        </div>
    </header>
    {#if error}<div class="error" role="alert">{error}</div>{/if}
    {#if membershipEntry}
        <p role="status">Preparing your membership checkout…</p>
    {:else if step < 4}
      <div class="columns">
        <main>

        {#if step === 1}
            <h1 bind:this={editor}>Book your spotlight on Comdex</h1>
            {#if !availability}
                <div class="panel" role="status">{busy ? "Loading schedules…" : "Schedules unavailable."}
                    {#if !busy}<button onclick={recover}>Retry</button>{/if}
                </div>
            {:else}
                <div class="pair">
                    {#each plans as plan}
                        {@const value = plan.id === "daily" ? "monthly" : "weekly"}
                        {@const product = catalog.find(p => p.code === modeCode(value))}
                        <button class="package panel" aria-pressed={mode === value} disabled={productDisabled(modeCode(value))}
                            onclick={() => choose(mode === value ? null : value)}>
                            <span class="row"><strong>{plan.id === "daily" ? "Daily" : "Weekly"}</strong>
                                <span class="tag">{productDisabled(modeCode(value)) ? "Unavailable" : plan.id === "weekly" ? "MOST BOOKED" : "MAX REACH"}</span>
                                <span class="radio">{#if mode === value}<Check size={16}/>{/if}</span>
                            </span>
                            <PlanPrice {product} {offers} {availability} compact/>
                            <span class="features">
                                {#each plan.features as feature}<span><Check size={14}/>{feature}</span>{/each}
                                {#each exclusions as exclusion}<span class="excluded"><X size={14}/>{exclusion}</span>{/each}
                            </span>
                        </button>
                    {/each}
                </div>
                {#if mode && !productDisabled(modeCode(mode))}
                    <section class="panel schedule">
                        <div class="months">
                            <h2>Publishing month</h2>
                            <div class="scroll">
                                {#each months ?? [] as m}
                                    {@const left = available(m)}
                                    <button disabled={!left} aria-pressed={m.month === month}
                                        onclick={() => { month = m.month; draft = undefined; feedback = ""; }}>
                                        {new Date(m.month + "T12:00:00").toLocaleDateString("en-IN",{month:"short",year:"numeric"})}
                                        <small>{left ? left + " left" : "Sold out"}</small>
                                    </button>
                                {/each}
                            </div>
                        </div>
                        {#if editing}<div class="row">Editing promotion <button class="link" onclick={() => resetDraft("Edit cancelled")}>Cancel edit</button></div>{/if}
                        {#snippet option(p: Promotion, blocked: boolean)}
                            {@const unavailable = blocked || unavailableKeys.includes(key(p))}
                            {@const uncertainTime = p.productCode === "weekly_promo" && needsCheck(p.day,p.time)}
                            {@const inCart = remainingCart.some(other => overlaps(other,p))}
                            {@const active = !!draft && key(draft) === key(p)}
                            {@const state = inCart ? "In cart" : unavailable ? "Booked" : active ? "Selected" : uncertainTime ? "Check availability" : "Available"}
                            <button class="slot" class:inCart disabled={unavailable || inCart} aria-pressed={active}
                                aria-label={(p.productCode === "weekly_promo" ? capitalize(p.day) + " " : "") + timeNames[p.time] + " " + state}
                                onclick={() => { draft = active ? undefined : p; feedback = ""; }}>
                                {#if p.productCode === "daily_promo"}<b>{timeNames[p.time]}</b> {state}
                                {:else if active}<Check size={17}/>
                                {:else if inCart || unavailable}<span>{state}</span><i>{inCart ? "✓" : "–"}</i>
                                {:else if uncertainTime}?{:else}<Plus size={15}/>{/if}
                            </button>
                        {/snippet}
                        {#if !month}<p>No more schedules available for this plan.</p>
                        {:else if mode === "weekly"}
                            <div class="row"><h2>Pick a weekly schedule</h2><small>One reel each week at the same time · IST</small></div>
                            <div class="week">
                                <span></span>{#each days as day}<b>{capitalize(day).slice(0,3)}</b>{/each}
                                {#each times as time}
                                    <strong>{timeNames[time]}</strong>
                                    {#each days as day}
                                        {@render option({productCode:"weekly_promo",month,day,time,includeFifthReel:false}, !weekly || weeklyBooked(day,time))}
                                    {/each}
                                {/each}
                            </div>
                            <div class="legend"><span>+ Available</span><span>✓ Selected</span><span>✓ In cart</span><span>– Booked</span></div>
                            {#if days.some(day => times.some(time => !weeklyBooked(day,time) && needsCheck(day,time)))}
                                <small class="center">Select a ? time to check availability.</small>
                            {/if}
                        {:else}
                            {@const daysInMonth = calendarDays(month)}
                            <div class="row"><h2>Publishing time (IST)</h2><small>{daysInMonth} reels · One every day for {daysInMonth} days</small></div>
                            <div class="daily">
                                {#each times as time}
                                    {@render option({productCode:"daily_promo",month,time}, !monthly?.availableTimes.includes(time))}
                                {/each}
                            </div>
                        {/if}
                        {#if draft}
                            {#if fifthEligible && draft.productCode === "weekly_promo"}
                                <label class="choice fifth"><input type="checkbox" bind:checked={draft.includeFifthReel}/>
                                    <span>Add fifth reel · {fifthDate(draft)} at {timeNames[draft.time]}</span>
                                    <strong>{fifthCharge != null ? "+" + money(fifthCharge) : "…"}</strong>
                                </label>
                            {/if}
                            {#if previewError}<p role="alert">{previewError}</p><button onclick={() => estimateRetry++}>Retry estimate</button>{/if}
                            <div class="preview">
                                <div><strong>{schedule(draft)}</strong>
                                    <small>{reelCount(draft)} reels · Estimated price {@render price(draftPrice)}</small>
                                    {#if priced}<small>Estimated order {money(priced.totalAmount)}{bundled ? " with free membership" : ""}</small>{/if}
                                </div>
                                <div class="draft-actions">
                                    <button class="primary" disabled={!draftPrice} onclick={commit}>{editing ? "Save changes" : "Add promotion to cart"} <ArrowRight size={16}/></button>
                                </div>
                            </div>
                        {/if}
                    </section>
                {/if}
                <label class="panel member choice" class:checked={membership}>
                    <input type="checkbox" role="switch" bind:checked={membership} disabled={productDisabled("group_membership") && !membership}
                        onchange={e => feedback = e.currentTarget.checked ? "Membership added" : "Membership removed"}/>
                    <span><strong>Lifetime GST-verified WhatsApp group</strong> · Pan-India steel buyers & sellers
                        <small>{productDisabled("group_membership") ? "Currently unavailable" : owned ? "Already a member" : membershipPrice?.totalAmount === 0 && promotions.length ? "Free with your promotion" : "One-time payment" + (groupOffer ? " · " + discountLabel(groupOffer) + " off with a qualifying promotion" : "")}</small>
                    </span>
                    {#if membership && !owned}{@render price(membershipPrice)}
                    {:else if !owned && base("group_membership") != null}<b>{money(base("group_membership")!)}</b>{/if}
                </label>
                <div role="status" class="green">{feedback}</div>
            {/if}

        {:else if step === 2}
            <div>
                <div class="row"><h1>Your business details</h1>
                    {#if import.meta.env.DEV}<button disabled={busy} onclick={quickFill}>Quick fill</button>{/if}
                </div>
                <p>Verify your GSTIN against GST records before reviewing your order.</p>
            </div>
            <form id="business" class="business-form" onsubmit={review}>
                <section class="panel" aria-label="GSTIN verification">
                    <fieldset class="gst-field" disabled={busy}>
                        <label for="gstin">GSTIN</label>
                        <div class="row gst-input">
                            <input id="gstin" autocomplete="off" autocapitalize="characters" spellcheck={false}
                                maxlength="15" required placeholder="22AAAAA0000A1ZC"
                                aria-describedby="gst-hint"
                                aria-invalid={business.gstin.length === 15 && !validBusinessGstin}
                                bind:value={() => business.gstin, gstChanged}/>
                            <button type="button" class="primary" class:verified={gstVerified}
                                disabled={!validBusinessGstin || verifying || !!verification} onclick={verifyGstin}>
                                {#if verifying}
                                    <LoaderCircle class="gst-spinner" size={16}/> Verifying…
                                {:else if gstVerified}
                                    <ShieldCheck size={16}/> Verified
                                {:else if verification}
                                    Checked
                                {:else}
                                    Verify GSTIN
                                {/if}
                            </button>
                        </div>
                        <small id="gst-hint" role="status">
                            {#if verifying}Checking GST records…
                            {:else if business.gstin && !validBusinessGstin}Enter a valid 15-character GSTIN.
                            {:else if !verification && !verificationError}Verify your GSTIN to continue.
                            {/if}
                        </small>
                        {#if verificationError}<p role="alert">{verificationError}</p>{/if}
                        {#if quoteError}<p role="alert">{quoteError}</p>{/if}
                    </fieldset>
                    {#if verification}
                        <GstVerificationResult result={verification}/>
                    {/if}
                </section>
                <fieldset class="panel" disabled={busy}>
                    <label>Firm name
                        {#if gstVerified && business.firmName === verification?.registration.firmName}
                            <span class="gst-source">{verification.sandbox ? "From sample records" : "From GST records"}</span>
                        {/if}
                        <input required maxlength="150" pattern=".*\S.*" autocomplete="organization" placeholder="Your registered firm" bind:value={business.firmName}/>
                    </label>
                    <label>Contact person (optional)<input maxlength="120" autocomplete="name" placeholder="Your name" bind:value={business.contactPerson}/></label>
                    <label>WhatsApp number<input required type="tel" pattern={'(?:[+]91[ \\-]?)?[6-9][0-9]{9}'} placeholder="+91 9876543210" bind:value={business.whatsapp} autocomplete="tel"/></label>
                    <label>Email address<input required type="email" placeholder="you@company.com" bind:value={business.email} autocomplete="email"/></label>
                    <label class="wide">What do you sell? (optional)<input maxlength="500" placeholder="e.g. TMT bars, wire rod, scrap" bind:value={business.productsDealtIn}/></label>
                </fieldset>
                <div class="timeline info">
                    <div><strong>Why GSTIN?</strong><p>We confirm your GST registration and check offer eligibility.</p></div>
                    <div><strong>Why WhatsApp?</strong><p>We send reel previews here for approval.</p></div>
                    <div><strong>Returning customer?</strong><p>Checkout won’t change your saved business profile.</p></div>
                </div>
            </form>
        {:else if step === 3 && quote}
            <div><h1>Review & confirm</h1><p>Check your schedules and business details before paying.</p></div>
            {#if pricingUpdate}<p class="panel" role="status">{pricingUpdate}</p>{/if}
            <div class="pair">
                <section class="panel review">
                    <div class="row"><h2>Plan & slots</h2><button class="link" disabled={busy} onclick={() => {step = 1; error = "";}}>Edit</button></div>
                    {#each reviewGroups as group}
                        <p>{title(group[0])} · {new Date(group[0].month + "T12:00:00").toLocaleDateString("en-IN",{month:"short",year:"numeric"})}</p>
                        {#each group as p}
                            <strong class="strip">
                                Every {p.productCode === "daily_promo" ? "day" : capitalize(p.day).slice(0,3)} · {timeNames[p.time].replace(" ",":00 ")}
                                {#if p.productCode === "weekly_promo" && p.includeFifthReel} · Fifth reel included{/if}
                            </strong>
                        {/each}
                    {/each}
                    {#if membershipPrice}<p>Lifetime WhatsApp group</p>{:else if owned}<p>Membership already owned</p>{/if}
                </section>
                <section class="panel review">
                    <div class="row"><h2>Business information</h2><button class="link" disabled={busy} onclick={back}>Edit</button></div>
                    <strong>{business.firmName}</strong>
                    <p>GSTIN {business.gstin}</p>
                    {#if business.contactPerson?.trim()}<p>Contact · {business.contactPerson}</p>{/if}
                    <p>WhatsApp {business.whatsapp}</p><p>{business.email}</p>
                    {#if business.productsDealtIn?.trim()}<p>Products · {business.productsDealtIn}</p>{/if}
                </section>
            </div>
            {#if promotions.length}{@render timeline()}{/if}
            <div class="panel terms">
                <input id="accept-policies" type="checkbox" bind:checked={accepted} disabled={busy}/>
                <label for="accept-policies">I agree to the
                    <a href={pages.terms.path} target="_blank" rel="noopener noreferrer">{pages.terms.title}</a>
                    and the <a href={pages.refunds.path} target="_blank" rel="noopener noreferrer">{pages.refunds.title}</a>.
                </label>
            </div>
        {/if}
        {#if step > 1}<button class="back" disabled={busy} onclick={back}><ArrowLeft size={16}/> Back</button>{/if}
        </main>
        {@render summary()}
      </div>

        {:else if step === 4 && receipt}
            <section class="panel payment">
                <div class="payment-symbol" class:success={isComplete(receipt)}>
                    {#if isComplete(receipt)}<Check size={32} />{:else}<Lock
                            size={32}
                        />{/if}
                </div>
                <h2>
                    {statusTitle(receipt)}
                </h2>
                <p>Order {receipt.orderId}</p>
                <strong class="payment-total">
                    {isComplete(receipt) ? "Paid " : "Order amount "}{money(receipt.totalAmount)}
                </strong>
                {#if isComplete(receipt)}
                    <p>Your payment and booking are confirmed.</p>
                    {#if receiptDetails}<h3>{receiptDetails.firmName}</h3>{/if}
                    {@render bookedSlots(true)}
                    {#if receiptDetails?.membership}
                        <p>Lifetime WhatsApp group · COMDEX coordinates admission after GST verification.</p>
                    {/if}
                    {#if receiptBookings?.length}{@render timeline()}{/if}
                {:else if receipt.status === "pending" && !receipt.requiresReview}
                    {@render bookedSlots(false)}
                {/if}
                <div class="payment-actions">
                    {#if isResolved(receipt)}
                        <button class="primary" onclick={() => location.replace("/checkout")}>
                            Make another booking
                        </button>
                    {:else}
                        <button disabled={busy} onclick={recover}>
                            Refresh payment status
                        </button>
                    {/if}
                    {@render whatsappSupport(receipt.orderId)}
                </div>
                <div><a href="/">Return to COMDEX</a></div>
            </section>
        {:else if step === 4}<section class="panel payment">
                <div class="payment-symbol">
                    {#if successful}<Check size={32} />{:else}<Lock
                            size={32}
                        />{/if}
                </div>
                <h2>{paymentPhase || "Checking order status"}</h2>
                {#if order}<p>Order {order.orderId}</p>
                    <strong class="payment-total">
                        {money(status?.totalAmount ?? order.amount)}
                    </strong>
                    {#if status?.requiresReview}
                        <p>Your payment needs manual review. Please do not pay again.</p>
                    {:else if successful}
                        <p>Your payment and booking are confirmed.</p>
                    {:else if status?.paymentStatus === "refunded"}
                        <p>Your payment has been refunded.</p>
                    {:else if status?.paymentStatus === "authorized" || status?.paymentStatus === "captured" || attempt.awaitingPaymentConfirmation}
                        <p>Your payment is awaiting final confirmation. Please do not pay again.</p>
                    {:else if status?.status === "cancelled"}
                        <p>The reservation is no longer active.</p>
                        {#if !attempt.cancellationRequested && isResolved(status)}
                            <button disabled={busy || polling} onclick={restart}>Choose new slots</button>
                        {/if}
                    {:else if unpaidReservation}
                        <p>
                            Reservation time remaining: {Math.floor(
                                remaining / 60,
                            )}:{String(remaining % 60).padStart(2, "0")}
                        </p>
                    {/if}
                    {#if successful}
                        {@render bookedSlots(true)}
                    {:else if status?.status === "pending" && !status.requiresReview && remaining > 0}
                        {@render bookedSlots(false)}
                    {/if}
                    <div class="payment-actions">
                        {#if resumable}
                            <button class="primary" disabled={busy || polling} onclick={pay}>
                                Resume payment · {money(status?.totalAmount ?? order.amount)}
                                <img class="gateway" src="/razorpay-logo.svg" alt="Razorpay"/>
                            </button>
                        {/if}
                        <button disabled={busy || polling} onclick={() => {
                            error = "";
                            void refreshStatus(true);
                        }}>
                            Refresh payment status
                        </button>
                        {#if cancellable}
                            <button class="cancel-order" disabled={busy || polling} onclick={() => cancelDialog.showModal()}>
                                Cancel order and start again
                            </button>
                        {/if}
                        {@render whatsappSupport(order.orderId)}
                    </div>
                {:else if !busy}
                    <button onclick={recover}>Retry status check</button>
                {/if}
                <p role="status">{busy ? "Processing…" : ""}</p>
                <a href="/">Return to COMDEX</a>
            </section>{/if}
    </div>
    <nav class="checkout-policies" class:aboveDock={step < 4} aria-label="Policies and contact">
        {#each publicPages as link}
            <a href={link.path} target="_blank" rel="noopener noreferrer">{link.title}</a>
        {/each}
    </nav>
    </div>
    <dialog bind:this={cancelDialog} class="cancel-dialog" aria-labelledby="cancel-title" aria-describedby="cancel-description">
        <h2 id="cancel-title">Cancel this order?</h2>
        <p id="cancel-description">Cancelling releases your reserved slots. You’ll return to product selection to start a new order.</p>
        <div class="payment-actions">
            <button onclick={() => cancelDialog.close()}>Keep order</button>
            <button class="cancel-order" disabled={busy || polling || !cancellable} onclick={cancelPendingOrder}>
                Cancel order and start again
            </button>
        </div>
    </dialog>
</div>
<style>
    :global(body:has(.checkout-app)), :global(html:has(.checkout-app)) {
        background:#f5f5fc;
        scroll-snap-type:none;
        color:#111633;
    }
    .checkout-app {
        --navy:#0e1231;
        --violet:#5046e5;
        --green:#117747;
        --border:#e1e3ef;
        --muted:#555e78;
        --comdex-logo-width:108px;
        min-height:100svh;
        font: 14px/1.42 Inter,system-ui,sans-serif;
        color:var(--navy);
        background:#f5f5fc;
    }
    .checkout-container {
        display:grid;
        grid-template-columns:minmax(0,1fr);
        grid-template-rows:1fr auto;
        min-height:100svh;
        max-width:1390px;
        margin:auto;
        padding:20px 28px;
    }
    .panel, .cancel-dialog {
        background:white;
        border-radius:18px;
        padding:17px;
        box-shadow:0 4px 18px #29225904;
    }
    h1,h2,h3,strong,b,button {font-weight:700}
    h1,h3,p,ol,ul,fieldset {margin:0;padding:0;border:0}
    fieldset input {box-sizing:border-box}
    .receipt-slots li span {display:block;width:auto;height:auto;background:transparent}
    h1 {font-size:clamp(23px,2.1vw,29px);letter-spacing:-.8px;line-height:1.25}
    h2 {font-size:16px;letter-spacing:-.25px}
    p,small {color:var(--muted);margin-top:3px}
    small {font-size:12px;display:block}
    a,.link {color:var(--violet);font-weight:600}
    a:hover,.link:hover {text-decoration:underline}
    .green,.saved strong {color:var(--green);font-weight:650}
    .error,[role="alert"] {color:#97312b;background:#fff0ee;padding:12px;border-radius:10px;margin-bottom:12px}
    .row,header,.choice,.progress,ol,li,.months,.legend,.preview,.terms,.dock,.payment-actions,.whatsapp-support {
        display:flex;align-items:center;gap:10px
    }
    .row,.terms,.preview,.dock {justify-content:space-between}
    header {gap:20px;margin-bottom:16px}
    header.panel {padding:12px 16px}
    header a {flex-shrink:0}
    ol,li {gap:8px;font-size:13px;font-weight:650;color:var(--muted)}
    li span,.radio,.discount-circle,.payment-symbol {display:grid;place-items:center;border-radius:50%}
    li span {width:26px;height:26px;background:#eef0f8}
    li.active {color:var(--navy)}
    li.active span,.package[aria-pressed=true] .radio {background:var(--violet);color:white;border-color:var(--violet)}
    li.done span {color:white;background:#1cbb70}
    ol li span {transition:background-color .15s,color .15s}
    ol li + li::before {
        content:'';width:clamp(10px,2.25vw,32px);height:3px;border-radius:4px;
        background:linear-gradient(90deg,#1cbb70 50%,#e4e5ef 50%) 100% 0 / 200% 100%;
        transition:background-position .23s ease-in-out;
    }
    ol li.done + li::before {background-position:0 0}
    ol li.done + li.active:not(.done) span {
        transition-delay:.23s;
        animation:step-pop .22s .23s ease-out;
    }
    .progress {margin-left:auto;padding:7px 13px;background:#f7f7ff;border-radius:14px;font-size:13px}
    .progress small {margin:0}
    .progress.saved {background:#edfcf5;--violet:#1cbb70}
    .discount-circle {width:50px;height:50px;border:5px solid #1cbb70;font-size:12px;font-weight:800;box-sizing:border-box}
    .columns {display:grid;grid-template-columns:minmax(0,2.55fr) minmax(315px,1fr);gap:18px;align-items:start}
    main,.items,.receipt-slots ul {display:grid;gap:14px;min-width:0;grid-template-columns:minmax(0,1fr)}
    .pair,fieldset,.timeline,.features,.week,.daily {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    button,input:not([type=checkbox]) {
        border:2px solid var(--border);
        background:white;
        border-radius:11px;
        min-height:42px;
        padding:8px 16px;
        color:var(--navy);
        transition:background-color .18s,border-color .18s,box-shadow .18s,transform .16s,opacity .18s;
    }
    button {display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}
    button:disabled {cursor:not-allowed;background:#f1f2f7;color:#81899f;border-color:transparent}
    button:hover:not(:disabled),input:focus {border-color:#948dfa}
    :focus-visible {outline:3px solid #9894fc;outline-offset:2px}
    button:active:not(:disabled) {transform:scale(.97)}
    .primary {
        position:relative;
        isolation:isolate;
        overflow:hidden;
        color:white;
        border:0;
        min-height:47px;
        background:#aaa5ef;
        transition:transform .16s;
    }
    .primary::before {
        content:"";
        position:absolute;
        inset:0 -30%;
        z-index:-1;
        background:linear-gradient(110deg,#4136cf,#573fee,#833fea,#4b39d8,#6946ee);
        background-size:180% 100%;
        animation:flow 4.5s ease-in-out infinite alternate;
        transition:opacity .24s,transform .38s ease,clip-path .34s ease;
        clip-path:inset(0);
    }
    .primary:disabled::before {opacity:0;clip-path:inset(0 100% 0 0);transform:translateX(-12%)}
    .primary:hover:not(:disabled)::before {transform:translateX(16%)}
    .primary:active:not(:disabled) {transform:scale(.98)}
    .primary:disabled {color:white;background:#aaa5ef}
    .gateway {width:76px;height:auto;filter:brightness(0) invert(1)}
    .link {border:0;min-height:28px;padding:3px 0;background:transparent;font-size:13px}
    .back {justify-self:start}
    .package {display:grid;grid-template-columns:minmax(0,1fr);align-content:start;text-align:left;gap:7px;border-radius:17px;padding:13px 15px}
    .package .row strong {font-size:18px}
    .package .row {justify-content:flex-start}
    .package .tag {font-size:11px;padding:3px 7px}
    .package .radio {margin-left:auto}
    .package[aria-pressed=true],.scroll button[aria-pressed=true] {
        border-color:var(--violet);box-shadow:0 6px 18px #5146e514
    }
    .radio {width:25px;height:25px;border:2px solid var(--border)}
    .features {border-top:1px dashed var(--border);padding-top:8px;row-gap:4px;font-weight:450;color:#292f4b;font-size:12px;line-height:1.35}
    .features span {display:flex;align-items:start;gap:4px}
    .features :global(svg) {color:var(--green);flex-shrink:0;stroke-width:2.6}
    .features .excluded {color:#677089}
    .excluded :global(svg) {color:#bd755b}
    .schedule {padding:14px 16px}
    .schedule h2 {font-size:15px;flex-shrink:0}
    .months {align-items:flex-start;padding-bottom:11px;border-bottom:1px solid #eeeef6;margin-bottom:10px}
    .months h2 {padding-top:7px}
    .scroll {display:grid;flex:1;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:8px;min-width:0}
    .scroll button {justify-content:space-between;gap:4px;padding:6px 8px;min-height:36px;font-size:13px}
    .scroll small {color:var(--green);margin:0;font-size:11px;font-weight:700}
    .scroll :disabled small {color:#a04b4b}
    .week,.daily {gap:6px;align-items:center;margin-top:9px;text-align:center;font-size:12px}
    .week {grid-template-columns:72px repeat(7,minmax(0,1fr))}
    .daily,.timeline {grid-template-columns:repeat(3,minmax(0,1fr))}
    .week b {color:var(--muted)}
    .week strong {text-align:left}
    .slot {padding:4px;min-height:38px;font-size:12px;border-radius:9px}
    .slot:not(:disabled) {color:var(--violet)}
    .slot:not(:disabled):hover {background:#f3f2ff}
    .slot[aria-pressed=true]:not(:disabled) {background:var(--violet);color:white;border-color:#3730a3;box-shadow:0 0 0 2px #dddafe}
    .slot[aria-pressed=true] :global(svg),.radio :global(svg),.success {animation:check .22s ease-out}
    button.inCart {background:#e3f8ed;color:#10764b;border-color:#b4eacb}
    .slot i {display:none}
    .legend {font-size:11px;color:var(--muted);margin-top:8px;justify-content:center;gap:16px}
    .legend span:nth-child(2) {color:var(--violet)}
    .legend span:nth-child(3) {color:var(--green)}
    .choice {cursor:pointer}
    input[type=checkbox] {width:21px;height:21px;flex-shrink:0;accent-color:var(--violet)}
    .choice span {flex:1}
    .fifth,.preview,.strip {background:#f2f2ff;margin-top:10px;border-radius:10px;padding:10px 12px;animation:reveal .2s ease-out}
    .fifth {animation:expand .22s ease-out}
    .draft-actions {display:flex;align-items:center;gap:12px;margin-left:auto}
    .draft-actions button {min-height:42px;line-height:1.2}
    .member {padding:11px 16px;border:2px solid var(--border);border-radius:15px}
    .member.checked {border-color:#25ba72;background:#effdf6}
    .member input {appearance:none;width:43px;height:25px;border-radius:20px;background:#a9afc3;padding:3px;cursor:pointer}
    .member input:checked {background:#1ab965}
    .member input::after {content:"";display:block;border-radius:50%;width:19px;height:19px;background:white;transition:transform .18s}
    .member input:checked::after {transform:translateX(18px)}

    h2 {margin:0}
    header {position:static;border:0}
    p {line-height:1.4}
    .cart {position:sticky;top:16px;max-height:calc(100dvh - 32px);overflow:auto;box-shadow:0 16px 34px #3030720c;font-size:13px}
    .cart h2 {font-size:17px}
    .tag,.strip {background:#edefff;color:#423db7;font-size:12px;padding:4px 9px;font-weight:650;border-radius:8px}
    .items {margin:12px 0;gap:7px}
    article,.receipt-slots li {padding:10px 12px;border-radius:10px;background:#f7f8fe;animation:highlight .25s ease-out}
    article .row {align-items:start}
    article p {font-size:12px}
    .cost {white-space:nowrap}
    s {font-size:12px;font-weight:500;color:var(--muted);margin-right:4px}
    .remove {color:#715465;margin-left:8px}
    .subtotal {border-top:1px dashed var(--border);padding:9px 0 4px;color:var(--muted)}
    .payable,.payment-total {background:var(--navy);color:white;padding:12px 15px;border-radius:13px;margin:13px 0}
    .payable b,.payment-total {font-size:26px;letter-spacing:-.7px;animation:reveal .2s ease-out}
    .cart .primary {width:100%}
    .business-form {display:grid;gap:14px;min-width:0}
    .gst-field {display:block}
    .gst-input input {text-transform:uppercase}
    .gst-input input::placeholder {text-transform:none}
    .gst-input button {flex-shrink:0;white-space:nowrap;min-height:46px;padding-inline:12px}
    .gst-input .verified:disabled {background:var(--violet);cursor:default}
    .gst-field [role="alert"] {margin:8px 0 0}
    .gst-source,.gst-cart-status {color:#126141;background:#e8f8ef;font-weight:650}
    .gst-source {border-radius:6px;padding:2px 6px;margin-left:4px;font-size:11px}
    .gst-cart-status {display:flex;align-items:center;gap:7px;padding:9px 11px;border-radius:10px;margin-bottom:12px}
    .gst-cart-status :global(svg) {flex-shrink:0}
    @media(prefers-reduced-motion:no-preference) {
        .gst-input :global(.gst-spinner) {animation:gst-spin .8s linear infinite}
    }
    @keyframes gst-spin {to {transform:rotate(360deg)}}
    .draft-note {padding:10px;margin-bottom:10px;background:#f5f4ff;border-radius:10px}
    .preview {flex-wrap:wrap}
    .center {text-align:center;font-size:11px;margin-top:10px}
    .dock {display:none}
    fieldset {gap:15px;min-width:0}
    fieldset label {display:block;font-size:13px;font-weight:650}
    .wide {grid-column:1/-1}
    input:not([type=checkbox]) {width:100%;min-width:0;font-weight:500;font-size:15px;padding:12px}
    fieldset label {margin-bottom:4px}
    fieldset label input {margin-top:4px}
    .timeline {font-size:13px;gap:16px;text-align:left}
    .info {grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .info div {background:white;border-radius:12px;padding:12px}
    .review,.payment {overflow-wrap:anywhere}
    .strip {display:block;margin-top:6px;border-radius:6px}
    .terms {padding:13px 16px;justify-content:start;border:2px solid var(--border);border-radius:13px;font-size:13px}
    .terms label {cursor:pointer}
    .terms a {text-decoration:underline;text-underline-offset:2px}
    .checkout-policies {
        display:flex;
        flex-wrap:wrap;
        justify-content:center;
        gap:0 22px;
        margin-top:24px;
        padding-top:10px;
        border-top:1px solid var(--border);
        font-size:12px;
    }
    .checkout-policies a {padding:8px 0;color:var(--muted);font-weight:500}
    .checkout-policies a:hover {color:var(--violet)}
    .payment,.cancel-dialog {margin:auto;text-align:center;width:min(780px,100%);padding:26px}
    .payment h2 {font-size:24px}
    .payment-symbol {width:60px;height:60px;margin:0 auto 16px;background:#eeedff;color:var(--violet)}
    .success {color:#118757;background:#ddfaec}
    .payment-total {display:inline-block;min-width:210px}
    .receipt-slots {margin:14px auto;max-width:520px}
    .receipt-slots ul {gap:6px;margin-top:10px}
    .receipt-slots li {justify-content:space-between;flex-wrap:wrap}
    .receipt-slots li::before {display:none}
    .payment-actions {flex-wrap:wrap;justify-content:center;margin:18px 0}
    .cancel-dialog {max-width:430px;color:var(--navy)}
    .cancel-dialog::backdrop {background:#0e12316b}
    .cancel-order {color:#a02c26}
    @keyframes flow {to{background-position:100% 50%}}
    @keyframes step-pop {0%,100%{transform:scale(1)}50%{transform:scale(1.16)}}
    @keyframes check {from{opacity:0;transform:scale(.65)}}
    @keyframes reveal {from{opacity:.5;transform:translateY(3px)}}
    @keyframes expand {from{opacity:0;transform:scaleY(.7)}}
    @keyframes highlight {from{background:#dcfae9}}
    @media(max-width:1100px) {
        .checkout-container {padding:14px}
        .columns {gap:12px}
        .package {padding:12px}
        header {gap:10px}
        ol,li {font-size:12px;gap:5px}
        ol li + li::before {width:12px}
        .week {grid-template-columns:50px repeat(7,minmax(0,1fr))}
    }
    @media(max-width:960px) {
        .checkout-policies.aboveDock {padding-bottom:calc(76px + env(safe-area-inset-bottom))}
        main > .back {display:none}
        .dock .back {flex:none;min-height:44px}
        .dock.withBack .link {margin-right:auto;min-height:44px}
        .columns {grid-template-columns:minmax(0,1fr)}
        .cart {position:static;max-height:none;overflow:visible}
        .dock {display:flex;position:fixed;z-index:10;bottom:0;left:0;right:0;background:white;padding:10px 14px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -4px 20px #25235214}
        .dock b {font-size:17px;color:var(--navy)}
        header {flex-wrap:wrap}
        ol {order:3;width:100%;justify-content:center}
        ol li + li::before {width:4vw}
    }
    @media(max-width:690px) {
        .checkout-container {padding:10px}
        .checkout-policies {margin-top:16px;gap:0 16px;padding-inline:4px}
        .checkout-policies a {padding:10px 0}
        .checkout-app {--comdex-logo-width:82px}
        .pair,fieldset,.timeline {grid-template-columns:minmax(0,1fr);gap:9px}
        .info {grid-template-columns:minmax(0,1fr)}
        .panel,header.panel {padding:12px;border-radius:14px}
        header.panel {padding:9px;gap:7px}
        .progress {font-size:11px;padding:6px 10px 6px 7px;gap:7px;border-radius:12px;flex:0 1 auto;min-width:0}
        .progress small {font-size:10px;line-height:1.25;margin-top:2px}
        .discount-circle {width:38px;height:38px;flex-shrink:0;border-width:4px;font-size:10px}
        ol {gap:0;align-items:flex-start}
        ol li {position:relative;flex-direction:column;font-size:11px;width:25%;text-align:center}
        ol li + li::before {position:absolute;top:12px;right:calc(50% + 17px);width:calc(100% - 34px)}
        .schedule .row,.preview,.months {align-items:stretch;flex-direction:column;gap:3px}
        .week {grid-template-columns:40px repeat(7,minmax(0,1fr));font-size:11px;gap:3px}
        .slot {padding:2px;border-radius:7px}
        .slot span {display:none}
        .slot i {display:inline;font-style:normal}
        .daily .slot {flex-direction:column;gap:2px}
        .legend {gap:9px;font-size:10px}
        .member {font-size:12px;gap:6px;flex-wrap:wrap}
        .member span {min-width:140px}
        .features {font-size:11px;gap:5px}
        .draft-actions {margin:6px 0 0}
        .draft-actions .primary {flex:1;padding-inline:8px}
        .months h2 {padding:0 0 6px}
        .scroll {grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
        .scroll button {font-size:12px;flex-wrap:wrap}
        .dock .gateway {width:58px}
        .dock .primary {flex-shrink:0}
        .dock .primary.pending {max-width:55%;text-wrap:balance}
        .dock {gap:6px;padding-inline:10px}
        .dock .primary {font-size:13px;padding-inline:10px}
        .dock .link {flex-wrap:wrap;gap:4px}
        .dock.withBack .link {flex-direction:column;align-items:flex-start;gap:1px;font-size:11px;color:var(--muted)}
        .dock.withBack {gap:10px}
        .progress,.dock {line-height:1.25}
        input:not([type=checkbox]) {font-size:16px}
    }
    @media(max-width:440px) {
        .dock .back {width:44px;padding:0}
        .dock .back span {display:none}
        .dock.withBack .primary {max-width:49%;flex-wrap:wrap;gap:3px 6px}
    }
    @media(max-width:360px) {
        .checkout-app {--comdex-logo-width:68px}
        .progress {padding:5px 6px;gap:5px}
        .dock.withBack b {font-size:15px}
    }
</style>
