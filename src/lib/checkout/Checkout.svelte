<script lang="ts">
    import ComdexLogo from "../components/ComdexLogo.svelte";
    import { orderSupportUrl } from "../data/brand";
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
    let receiptBookings = $state<ReceiptBooking[]>();
    let uncertain = $state(false);
    import { onMount } from "svelte";
    import {
        Lock,
        Check,
        ArrowLeft,
        ArrowRight,
        Trash2,
        Building2,
        Users,
        Pencil,
        Clapperboard,
        Layers3,
        MessageCircle,
    } from "@lucide/svelte";
    import {
        days,
        times,
        getCheckoutEstimate,
        type EstimateResponse,
        getCheckoutAvailability,
        getProductCatalog,
        lookupBusiness,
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
        type CatalogProduct,
        type ProductCode,
        type Day,
        type Time,
    } from "../api";
    import {
        money,
        monthName,
        dailyLabel,
        label,
        key,
        overlaps,
        occurrences,
        validGstin,
        timeNames,
    } from "./utils";
    let step = $state(1),
        mode = $state(
            new URLSearchParams(location.search).get("plan") === "daily"
                ? "monthly"
                : "weekly",
        ),
        availability = $state<Availability>(),
        month = $state(""),
        expandedMonths = $state<string[]>([]),
        promotions = $state<Promotion[]>([]),
        membership = $state(true),
        busy = $state(false),
        error = $state(""),
        lookup = $state(""),
        quote = $state<Quote>(),
        order = $state<Order>(),
        business = $state<Business>({
            gstin: "",
            firmName: "",
            whatsapp: "",
            email: "",
        });
    let lookupVersion = 0,
        lookupTimer: ReturnType<typeof setTimeout>,
        lookupAbort: AbortController | undefined;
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
    let fifthError = $state(false);
    let estimateKey = $state(""),
        fifthPrices = $state<Record<string, number>>({}),
        pricingUpdate = $state("");
    const selectionKey = $derived(
        JSON.stringify({ promotions, includeGroupMembership: membership }),
    );
    const eligibleFifths = $derived(
        promotions.filter(
            (p): p is Extract<Promotion, { productCode: "weekly_promo" }> =>
                p.productCode === "weekly_promo" &&
                occurrences(p.month, p.day) === 5,
        ),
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
    function promotionPrice(p: Promotion) {
        return currentPrice?.items.find(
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
    $effect(() => {
        fifthError = false;
        const slots = eligibleFifths.map((p) => ({
            ...p,
            includeFifthReel: true as const,
        }));
        estimateRetry;
        const abort = new AbortController();
        const timer = setTimeout(() => {
            void Promise.all(
                slots.map(async (p) => {
                    try {
                        const result = await getCheckoutEstimate(
                            { promotions: [p], includeGroupMembership: false },
                            abort.signal,
                        );
                        if (!abort.signal.aborted) {
                            const item = result.items.find(
                                (i) => i.productCode === "weekly_promo",
                            );
                            if (item)
                                fifthPrices = {
                                    ...fifthPrices,
                                    [key(p)]: item.surchargeAmount,
                                };
                        }
                    } catch {
                        if (!abort.signal.aborted) fifthError = true;
                    }
                }),
            );
        }, 350);
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    });
    const weekly = $derived(
        availability?.weekly.find((m) => m.month === month),
    );
    const titles = [
        "Select products",
        "Business information",
        "Review order",
        "Payment & confirmation",
    ];
    const payload = () => ({
        gstin: business.gstin,
        promotions: $state.snapshot(promotions),
        includeGroupMembership: membership,
    });
    function fingerprint() {
        return JSON.stringify({
            ...payload(),
            business: $state.snapshot(business),
        });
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
            month =
                availability.weekly.find((m) => m.availableCount > 0)?.month ??
                availability.weekly[0]?.month ??
                "";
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
            clearTimeout(lookupTimer);
            lookupAbort?.abort();
            statusAbort.abort();
            catalogAbort.abort();
        };
    });
    $effect(() => {
        const current = fingerprint();
        const stage = step;
        if (order || stage >= 3) return;
        quote = undefined;
        quoteFingerprint = "";
        if (!validGstin(business.gstin) || (!promotions.length && !membership))
            return;
        const abort = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const result = await getCheckoutQuote(payload(), abort.signal);
                if (!abort.signal.aborted && current === fingerprint()) {
                    quote = result;
                    quoteFingerprint = current;
                }
            } catch {}
        }, 500);
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    });
    function cartConflict(p: Promotion) {
        return promotions.some((other) => key(other) !== key(p) && overlaps(p, other));
    }
    function selected(p: Promotion) {
        return promotions.some((other) => key(other) === key(p));
    }
    function toggle(p: Promotion) {
        if (selected(p)) {
            promotions = promotions.filter((other) => key(other) !== key(p));
        } else if (!cartConflict(p)) {
            promotions = [...promotions, p];
        }
        quote = undefined;
    }
    function toggleMonth(value: string) {
        expandedMonths = expandedMonths.includes(value)
            ? expandedMonths.filter((month) => month !== value)
            : [...expandedMonths, value];
    }
    function weeklyAvailable(m: Availability["weekly"][number]) {
        const availableTimes = availability?.monthly.find((entry) => entry.month === m.month)?.availableTimes;
        const dailyInCart = promotions.filter((p) =>
            p.productCode === "daily_promo" && p.month === m.month && availableTimes?.includes(p.time)
        ).length;
        return m.availableCount - dailyInCart * days.length;
    }
    function weeklyBooked(day: Day, time: Time) {
        const bookings = weekly?.bookedSlots.filter((slot) => slot.day === day) ?? [];
        if (weekly?.availableCount === 0 || bookings.some((slot) => slot.time === time)) return true;
        // Weekly entries can omit the time. Monthly availability identifies columns that are free on every weekday.
        const availableTimes = availability?.monthly.find((entry) => entry.month === month)?.availableTimes ?? [];
        return !availableTimes.includes(time) && bookings.length >= times.length - availableTimes.length;
    }
    const quickFill = import.meta.env.DEV
        ? () => {
              business = {
                  gstin: "27AAACR5055K1Z7",
                  firmName: "Reliance Industries Limited",
                  whatsapp: "8602261680",
                  email: "priyanshupanda202@proton.me",
              };
              error = "";
              gstChanged();
          }
        : undefined;

    function gstChanged() {
        business.gstin = business.gstin.toUpperCase().trim();
        error = "";
        const version = ++lookupVersion;
        clearTimeout(lookupTimer);
        lookupAbort?.abort();
        lookup = "";
        quote = undefined;
        if (!validGstin(business.gstin)) return;
        lookupTimer = setTimeout(async () => {
            lookupAbort = new AbortController();
            try {
                const result = await lookupBusiness(
                    business.gstin,
                    lookupAbort.signal,
                );
                if (disposed || version !== lookupVersion) return;
                if (!business.firmName.trim() && result.firmName)
                    business.firmName = result.firmName;
            } catch {
            }
        }, 350);
    }
    async function review(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        error = "";
        if (!validGstin(business.gstin)) {
            error = "Enter a valid GSTIN.";
            return;
        }
        busy = true;
        const current = fingerprint();
        try {
            const result =
                quote && quoteFingerprint === current
                    ? quote
                    : await getCheckoutQuote(payload());
            if (current !== fingerprint()) return;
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
            } catch {}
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
        if (!attempt.cancellationRequested && isComplete(result)) {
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
                if (!quote || quoteFingerprint !== fingerprint()) {
                    error = "Review your updated quotation before paying.";
                    return;
                }
                const request = {
                    ...payload(),
                    expectedTotalAmount: quote.totalAmount,
                    firmName: business.firmName,
                    whatsapp: business.whatsapp,
                    email: business.email,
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
                saveReceiptBookings(order.orderId, bookings);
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
        expandedMonths = [];
        membership = false;
        quote = undefined;
        quoteFingerprint = "";
        requestFingerprint = "";
        pricingUpdate = "";
        estimate = undefined;
        estimateKey = "";
        fifthPrices = {};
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
    function itemLabel(item: Quote["items"][number]) {
        if (item.productCode === "group_membership")
            return "Lifetime WhatsApp membership";
        const slot = item.slots[0];
        return slot
            ? item.productCode === "daily_promo"
                ? dailyLabel(slot)
                : `${monthName(slot.month)} · ${slot.day} · ${timeNames[slot.time]}`
            : "Promotion booking";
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
                                Daily promotion · Every day
                            {:else}
                                Weekly promotion · {slot.day[0].toUpperCase() + slot.day.slice(1)}s · {slot.includeFifthReel ? "5 reels" : "4 reels"}
                            {/if}
                        </span>
                    </li>
                {/each}
            </ul>
        </section>
    {:else if receiptBookings}
        <p>This order has no reel slots.</p>
    {:else if confirmed}
        <p>Contact COMDEX with your order ID for slot details.</p>
    {/if}
{/snippet}

<svelte:head><title>COMDEX | Checkout</title></svelte:head>
<div class="checkout-app">
    <div class="checkout-container">
        <ol class="progress">
            {#each titles as title, i}<li
                    class:current={step === i + 1}
                    class:done={step > i + 1}
                    aria-current={step === i + 1 ? "step" : undefined}
                >
                    <span>
                        {#if step > i + 1}<Check size={15} />{:else}{i + 1}{/if}
                    </span><b>{title}</b>
                </li>{/each}
        </ol>
        {#key step}<div class="checkout-heading">
                <ComdexLogo alt="COMDEX Advertising" lightSurface />
                <h1>{titles[step - 1]}</h1>
                <p>
                    {step === 1
                        ? "Choose when your business takes the spotlight."
                        : step === 2
                          ? "Tell us about your business."
                          : step === 3
                            ? "Check your selections and final quotation."
                            : receipt
                              ? "Booking details"
                              : "Complete your payment securely."}
                </p>
            </div>{/key}
        {#if error}<div class="error" role="alert">{error}</div>{/if}
        {#if step === 1}
            <div class="checkout-columns">
                <section class="panel">
                    {#if !availability}{#if !order && !busy}<button
                                onclick={recover}
                            >
                                Retry status check
                            </button>{/if}
                        <p role="status">
                            {busy
                                ? "Loading availability…"
                                : "Availability could not be loaded."}
                        </p>
                        {#if !busy}<button onclick={load}>
                                Retry
                            </button>{/if}{:else}
                        <div class="product-modes">
                            {#each ["monthly", "weekly"] as m}
                                <button
                                    class:selected={mode === m}
                                    class:monthly-mode={m === "monthly"}
                                    aria-pressed={mode === m}
                                    onclick={() => (mode = m)}
                                >
                                    <span class="product-top">
                                        <span class="product-icon">
                                            {#if m === "monthly"}<Layers3
                                                    size={23}
                                                />{:else}<Clapperboard
                                                    size={23}
                                                />{/if}
                                        </span><span
                                            class="mode-indicator"
                                            aria-hidden="true"
                                        >
                                            {#if mode === m}<Check
                                                    size={13}
                                                />{/if}
                                        </span>
                                    </span>
                                    <span class="product-copy">
                                        <strong>
                                            {m === "monthly"
                                                ? "Daily promotion"
                                                : "Weekly promotion"}
                                        </strong><span>
                                            {m === "monthly"
                                                ? "Publish at the same time every day."
                                                : "Your brand, every week."}
                                        </span>
                                    </span>
                                    <span
                                        class="schedule-art"
                                        aria-hidden="true"
                                    >
                                        {#each Array.from({ length: (m === "monthly" ? times.length : 4) * days.length }) as _, i}<i
                                                class:filled={m === "monthly"
                                                    ? Math.floor(i / days.length) === 1
                                                    : i % days.length === 2}
                                            ></i>{/each}
                                    </span>
                                    <span class="product-bottom">
                                        <b>
                                            {m === "monthly"
                                                ? "1 reel per day"
                                                : "Weekly reels"}
                                        </b><span>
                                            {productDisabled(modeCode(m))
                                                ? "Currently unavailable"
                                                : m === "monthly"
                                                ? "Full month"
                                                : "4 reels"}
                                        </span>
                                    </span>
                                </button>
                            {/each}
                        </div>
                        {#if productDisabled(modeCode(mode))}
                            <p class="hint">This promotion is currently unavailable.</p>
                        {:else if mode === "monthly"}<h2>Select your months</h2>
                            <p class="hint">
                                Each daily promotion publishes one reel at the
                                chosen time (IST) every day of the month.
                            </p>
                            <div class="months">
                                {#each availability.monthly as m (m.month)}
                                    {@const options = times.map((time) => ({
                                        productCode: "daily_promo" as const,
                                        month: m.month,
                                        time,
                                    }))}
                                    {@const remaining = options.filter((p) =>
                                        m.availableTimes.includes(p.time) && !selected(p) && !cartConflict(p)
                                    ).length}
                                    {@const expanded = expandedMonths.includes(m.month)}
                                    <div class="daily-month">
                                        <button
                                            class:selected={expanded}
                                            aria-expanded={expanded}
                                            disabled={!expanded && !remaining && !options.some(selected)}
                                            onclick={() => toggleMonth(m.month)}
                                        >
                                            <strong>{monthName(m.month)}</strong>
                                            <span>{remaining} daily {remaining === 1 ? "time" : "times"} available</span>
                                        </button>
                                        {#if expanded}
                                            <div class="daily-times" role="group" aria-label={`Daily publishing times for ${monthName(m.month)}`}>
                                                {#each options as p (p.time)}
                                                    {@const inCart = selected(p)}
                                                    {@const available = m.availableTimes.includes(p.time)}
                                                    {@const conflict = cartConflict(p)}
                                                    <button
                                                        class:selected={inCart}
                                                        aria-pressed={inCart}
                                                        disabled={!inCart && (!available || conflict)}
                                                        onclick={() => toggle(p)}
                                                    >
                                                        <strong>{timeNames[p.time]}</strong>
                                                        <span>{inCart ? "In cart" : !available ? "Unavailable" : conflict ? "Weekly in cart" : "Available"}</span>
                                                    </button>
                                                {/each}
                                            </div>
                                        {/if}
                                    </div>
                                {/each}
                            </div>
                        {:else}<h2>Choose a month</h2>
                            <div
                                class="month-options"
                                aria-label="Booking month"
                            >
                                {#each availability.weekly as m}
                                    {@const free = weeklyAvailable(m)}
                                    <button
                                        class:selected={month === m.month}
                                        onclick={() => (month = m.month)}
                                        aria-pressed={month === m.month}
                                    >
                                        <span
                                            class="status-dot"
                                            class:unavailable={free === 0}
                                        ></span>{monthName(m.month)}<span>
                                            {free} free
                                        </span>
                                    </button>{/each}
                            </div>
                            <h2>Select recurring slots</h2>
                            <p class="hint">
                                Each selection repeats every week in {monthName(
                                    month,
                                )}.
                            </p>
                            <div class="schedule">
                                <div></div>
                                {#each times as time}<strong>
                                        {timeNames[time]}
                                    </strong>{/each}{#each days as day}<span
                                        class="day"
                                    >
                                        {day.slice(0, 3)}
                                    </span>{#each times as time}
                                        {@const p = { productCode: "weekly_promo" as const, month, day, time, includeFifthReel: false }}
                                        {@const inCart = selected(p)}
                                        {@const blocked = weeklyBooked(day, time) || cartConflict(p)}
                                        <button
                                            disabled={!inCart && blocked}
                                            aria-label={`Every ${day}, ${timeNames[time]}, ${monthName(month)}`}
                                            aria-pressed={inCart}
                                            class:selected={inCart}
                                            onclick={() => toggle(p)}
                                        >
                                            {#if inCart}<Check
                                                    size={16}
                                                />{:else if blocked}<Lock
                                                    size={14}
                                                />{:else}<span>+</span>{/if}
                                        </button>{/each}{/each}
                            </div>{/if}

                        {#if eligibleFifths.length}<div class="fifth-options">
                                <h2>Optional fifth reels</h2>
                                {#each eligibleFifths as p (key(p))}
                                    <label class="fifth">
                                        <input
                                            type="checkbox"
                                            bind:checked={p.includeFifthReel}
                                        /><span>
                                            <strong>{label(p)}</strong><small>
                                                Add fifth reel — {fifthPrices[
                                                    key(p)
                                                ] !== undefined
                                                    ? money(fifthPrices[key(p)])
                                                    : fifthError
                                                      ? "Charge unavailable"
                                                      : "Checking charge…"}
                                            </small>
                                        </span>
                                    </label>
                                {/each}{#if fifthError}<button
                                        onclick={() => estimateRetry++}
                                    >
                                        Retry add-on pricing
                                    </button>{/if}
                            </div>{/if}
                        <label class="membership-choice">
                            <input
                                type="checkbox"
                                bind:checked={membership}
                                disabled={productDisabled("group_membership") && !membership}
                            /><span>
                                <strong>
                                    Lifetime WhatsApp group membership
                                </strong><small>{productDisabled("group_membership") ? "Currently unavailable" : "One-time membership"}</small>
                            </span>
                            {#if membershipPrice}<span class="inline-price">
                                    {#if membershipPrice.discountAmount}<s>
                                            {money(membershipPrice.unitPrice)}
                                        </s>{/if}<b>
                                        {membershipPrice.totalAmount === 0
                                            ? "Free"
                                            : money(
                                                  membershipPrice.totalAmount,
                                              )}
                                    </b>
                                </span>{/if}
                        </label>{/if}
                </section>
                <aside class="panel cart" aria-busy={estimating}>
                    <h2>Your selections</h2>
                    <div class="estimate-status" role="status">
                        {estimating
                            ? "Updating prices…"
                            : estimateError
                              ? "Prices unavailable"
                              : ""}
                    </div>
                    {#if !promotions.length}<p class="hint">
                            No promotions selected. You can purchase membership
                            on its own.
                        </p>{/if}
                    {#each promotions as p (key(p))}
                        {@const price = promotionPrice(p)}
                        <div class="cart-item">
                            <div>
                                <strong>{label(p)}</strong><small>
                                    {p.productCode === "weekly_promo"
                                        ? "Weekly promotion"
                                        : "Daily promotion"}
                                </small>
                            </div>
                            <button
                                class="icon-button"
                                aria-label={`Remove ${label(p)}`}
                                onclick={() =>
                                    (promotions = promotions.filter(
                                        (x) => key(x) !== key(p),
                                    ))}
                            >
                                <Trash2 size={16} />
                            </button>
                            {#if price}<div class="summary-price">
                                    <span>
                                        {#if price.discountAmount}<s>
                                                {money(price.unitPrice)}
                                            </s>{/if}<b>
                                            {money(
                                                price.totalAmount -
                                                    price.surchargeAmount,
                                            )}
                                        </b>
                                    </span>
                                    {#if price.surchargeAmount}<span>
                                            Fifth reel <b>
                                                +{money(price.surchargeAmount)}
                                            </b>
                                        </span>{/if}
                                    {#if price.discountAmount}<small
                                            class="discount"
                                        >
                                            Discount −{money(
                                                price.discountAmount,
                                            )}
                                        </small>{/if}
                                </div>{:else}<div class="summary-price">
                                    —
                                </div>{/if}
                        </div>
                    {/each}
                    {#if membership}<div class="summary-row">
                            <span>Group membership</span><span
                                class="inline-price"
                            >
                                {#if membershipPrice}{#if membershipPrice.discountAmount}<s>
                                            {money(membershipPrice.unitPrice)}
                                        </s>{/if}<b>
                                        {membershipPrice.totalAmount === 0
                                            ? "Free"
                                            : money(
                                                  membershipPrice.totalAmount,
                                              )}
                                    </b>{:else}—{/if}
                            </span>
                        </div>{/if}
                    {#if currentPrice}<div class="summary-row discount">
                            <span>Total savings</span><b>
                                {money(currentPrice.discountAmount)}
                            </b>
                        </div>{/if}
                    <div class="summary-row total">
                        <span>
                            {quote && quoteFingerprint === fingerprint()
                                ? "Confirmed total"
                                : "Estimated total"}
                        </span><b>
                            {currentPrice
                                ? money(currentPrice.totalAmount)
                                : "—"}
                        </b>
                    </div>
                    <p class="hint">
                        Final eligibility confirmed using your GSTIN.
                    </p>
                    {#if estimateError}<p class="field-error" role="alert">
                            {estimateError}
                        </p>
                        <button onclick={() => estimateRetry++}>
                            Retry estimate
                        </button>{/if}
                    <button
                        class="primary"
                        disabled={busy ||
                            estimating ||
                            !!estimateError ||
                            !currentPrice ||
                            !availability ||
                            (!promotions.length && !membership)}
                        onclick={() => {
                            step = 2;
                            error = "";
                        }}
                    >
                        Continue <ArrowRight size={16} />
                    </button>
                </aside>
            </div>
        {:else if step === 2}<form
                class="panel business-form"
                onsubmit={review}
            >
                {#if import.meta.env.DEV}
                    <div class="mb-4 flex justify-end">
                        <button
                            type="button"
                            disabled={busy}
                            onclick={quickFill}
                        >
                            Quick fill
                        </button>
                    </div>
                {/if}
                <label>
                    GSTIN<input
                        autocomplete="off"
                        maxlength="15"
                        required
                        value={business.gstin}
                        oninput={(e) => {
                            business.gstin = e.currentTarget.value;
                            gstChanged();
                        }}
                        aria-invalid={!!business.gstin &&
                            !validGstin(business.gstin)}
                    />
                </label>{#if business.gstin && !validGstin(business.gstin)}<p
                        class="field-error"
                    >
                        Enter a valid 15-character GSTIN in the required format.
                    </p>{/if}
                <label>
                    Firm name<input
                        required
                        maxlength="150"
                        bind:value={business.firmName}
                        pattern=".*\S.*"
                        autocomplete="organization"
                    />
                </label><label>
                    WhatsApp number<input
                        required
                        type="tel"
                        pattern="(?:\+91[ -]?)?[6-9][0-9]{9}"
                        placeholder="9876543210"
                        bind:value={business.whatsapp}
                        autocomplete="tel"
                    /><small>
                        10-digit Indian mobile number, optionally prefixed with
                        +91.
                    </small>
                </label><label>
                    Email address<input
                        required
                        type="email"
                        bind:value={business.email}
                        autocomplete="email"
                    />
                </label>
                <div class="form-actions">
                    <button type="button" disabled={busy} onclick={back}>
                        <ArrowLeft size={16} /> Back
                    </button><button class="primary" disabled={busy}>
                        {busy ? "Preparing quotation…" : "Review order"}
                    </button>
                </div>
            </form>
        {:else if step === 3 && quote}
            <div class="checkout-columns review-layout">
                {#if pricingUpdate}<p class="pricing-update" role="status">
                        {pricingUpdate}
                    </p>{/if}
                <div class="review-main">
                    <section
                        class="panel review-bookings"
                        aria-label="Selected products"
                    >
                        <div class="review-section-title">
                            <h2>
                                Selected products <span>
                                    {quote.items.length}
                                </span>
                            </h2>
                            <button
                                class="edit-link"
                                disabled={busy}
                                onclick={() => {
                                    step = 1;
                                    quote = undefined;
                                    error = "";
                                }}
                            >
                                <Pencil size={13} /> Edit selections
                            </button>
                        </div>
                        {#each quote.items as item}
                            <article class="review-booking">
                                <div
                                    class="booking-icon"
                                    class:monthly-icon={item.productCode ===
                                        "daily_promo"}
                                    class:community-icon-light={item.productCode ===
                                        "group_membership"}
                                >
                                    {#if item.productCode === "group_membership"}<Users
                                            size={20}
                                        />{:else if item.productCode === "daily_promo"}<Layers3
                                            size={20}
                                        />{:else}<Clapperboard size={20} />{/if}
                                </div>
                                <div class="booking-content">
                                    <div class="booking-title">
                                        <h3>
                                            {item.productCode === "weekly_promo"
                                                ? "Weekly promotion"
                                                : item.productCode ===
                                                    "daily_promo"
                                                  ? "Daily promotion"
                                                  : "Lifetime group membership"}
                                        </h3>
                                        <strong>
                                            {money(item.totalAmount)}
                                        </strong>
                                    </div>
                                    <p>{itemLabel(item)}</p>
                                    <div class="item-breakdown">
                                        <span>
                                            Original price <b>
                                                {money(item.unitPrice)}
                                            </b>
                                        </span>{#if item.surchargeAmount}<span>
                                                Fifth reel <b>
                                                    +{money(
                                                        item.surchargeAmount,
                                                    )}
                                                </b>
                                            </span>{/if}{#if item.discountAmount}<span
                                                class="discount"
                                            >
                                                {item.productCode ===
                                                "group_membership"
                                                    ? "Membership included"
                                                    : "Introductory offer"}
                                                <b>
                                                    −{money(
                                                        item.discountAmount,
                                                    )}
                                                </b>
                                            </span>{/if}
                                    </div>
                                </div>
                            </article>
                        {/each}
                    </section>
                    <section
                        class="panel business-review"
                        aria-label="Business information"
                    >
                        <div class="review-section-title">
                            <h2>
                                <Building2 size={18} /> Business information
                            </h2>
                            <button
                                class="edit-link"
                                disabled={busy}
                                onclick={back}
                            >
                                <Pencil size={13} /> Edit
                            </button>
                        </div>
                        <dl>
                            <div>
                                <dt>Firm name</dt>
                                <dd>{business.firmName}</dd>
                            </div>
                            <div>
                                <dt>GSTIN</dt>
                                <dd>{business.gstin}</dd>
                            </div>
                            <div>
                                <dt>WhatsApp number</dt>
                                <dd>{business.whatsapp}</dd>
                            </div>
                            <div>
                                <dt>Email address</dt>
                                <dd>{business.email}</dd>
                            </div>
                        </dl>
                    </section>
                </div>
                <aside
                    class="panel review-payment"
                    aria-label="Order total and checkout"
                >
                    <h2>Order summary</h2>
                    <div class="summary-row">
                        <span>Subtotal including add-ons</span><b>
                            {money(quote.subtotalAmount)}
                        </b>
                    </div>
                    <div class="summary-row discount">
                        <span>Total discounts</span><b>
                            −{money(quote.discountAmount)}
                        </b>
                    </div>
                    <div class="review-payable">
                        <span>Total payable</span><strong>
                            {money(quote.totalAmount)}
                        </strong>
                    </div>
                    <button
                        class="primary checkout-pay"
                        disabled={busy ||
                            !quote ||
                            quoteFingerprint !== fingerprint()}
                        onclick={pay}
                    >
                        <span>
                            {busy ? "Creating order…" : "Checkout with"}
                        </span><img
                            src="/razorpay-logo.svg"
                            alt="Razorpay"
                            width="100"
                            height="22"
                        /><ArrowRight size={17} />
                    </button>
                    <div class="simulation-note">
                        <Lock size={15} />
                        <p>
                            Payment is confirmed only after COMDEX verifies your
                            transaction.
                        </p>
                    </div>
                    <p class="availability-note">
                        Availability and pricing are rechecked before your order
                        is created.
                    </p>
                </aside>
            </div>
        {:else if step === 4 && receipt}
            <section class="panel payment">
                <div class="payment-symbol">
                    {#if isComplete(receipt)}<Check size={32} />{:else}<Lock
                            size={32}
                        />{/if}
                </div>
                <h2>
                    {statusTitle(receipt)}
                </h2>
                <p>Order {receipt.orderId}</p>
                <strong class="payment-total">
                    {money(receipt.totalAmount)}
                </strong>
                {#if isComplete(receipt)}
                    <p>Your payment and booking are confirmed.</p>
                    {@render bookedSlots(true)}
                {:else if receipt.status === "pending" && !receipt.requiresReview}
                    {@render bookedSlots(false)}
                {/if}
                <div class="payment-actions">
                    {#if isComplete(receipt)}
                        <button class="primary" onclick={() => location.assign("/checkout")}>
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
                                Resume payment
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
    .payment-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        margin: 16px 0;
    }
    .receipt-slots {
        max-width: 460px;
        margin: 20px auto;
        text-align: left;
    }
    .receipt-slots h3 {
        margin-bottom: 8px;
    }
    .receipt-slots ul {
        display: grid;
        gap: 8px;
        padding: 0;
        margin: 0;
        list-style: none;
    }
    .receipt-slots li {
        display: grid;
        gap: 4px;
        padding: 12px 14px;
        border: 1px solid #e8e4f0;
        border-radius: 5px;
        background: #fdfcfe;
        font-size: 14px;
    }
    .receipt-slots span {
        color: #687181;
        font-size: 13px;
    }
    button.cancel-order {
        background: #fff4f3;
        border-color: #e5a6a1;
        color: #982c25;
    }
    button.cancel-order:hover:not(:disabled) {
        background: #ffe6e3;
        border-color: #bd5c55;
    }
    .cancel-dialog {
        width: min(440px, calc(100% - 32px));
        margin: auto;
        padding: 24px;
        border: 1px solid #dedfe6;
        border-radius: 16px;
        background: #fff;
        color: #202637;
    }
    .cancel-dialog::backdrop {
        background: #20263766;
    }
    :global(body:has(.checkout-app)) {
        background: #f6f7fa;
        color: #202637;
        scroll-snap-type: none;
    }
    :global(html:has(.checkout-app)) {
        scroll-snap-type: none;
    }
    .checkout-app {
        min-height: 100svh;
        background: #f6f7fa;
        color: #202637;
        font-family: Inter, sans-serif;
    }
    .checkout-app p {
        color: #687181;
    }
    .checkout-container {
        max-width: 1140px;
        padding: 32px 24px 70px;
        margin: auto;
    }
    .progress {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        padding: 0;
        list-style: none;
        gap: 16px;
        margin-bottom: 36px;
    }
    .progress li {
        display: flex;
        align-items: center;
        gap: 10px;
        color: #7b8494;
        font-size: 14px;
    }
    .progress li > span {
        display: grid;
        place-items: center;
        width: 29px;
        height: 29px;
        border: 1px solid #d7dce5;
        border-radius: 50%;
        flex-shrink: 0;
    }
    .progress .current {
        color: #6146b8;
    }
    .progress .current > span,
    .progress .done > span {
        background: #eee9fa;
        border-color: #d9cef3;
        color: #6146b8;
    }
    .checkout-heading {
        margin-bottom: 24px;
    }
    .checkout-heading h1 {
        font:
            600 30px/1.3 Inter,
            sans-serif;
        letter-spacing: -0.7px;
        margin: 10px 0;
    }
    .checkout-heading p {
        font-size: 15px;
    }
    .checkout-columns {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr);
        gap: 24px;
        align-items: start;
    }
    .panel {
        background: #fff;
        border: 1px solid #e0e4eb;
        border-radius: 9px;
        padding: 26px;
        box-shadow: 0 3px 12px #1c263304;
    }
    .panel h2 {
        font:
            600 19px/1.4 Inter,
            sans-serif;
        letter-spacing: -0.3px;
        margin: 20px 0 12px;
    }
    .panel h2:first-child {
        margin-top: 0;
    }
    button,
    .whatsapp-support {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border: 1px solid #dce0e8;
        border-radius: 5px;
        padding: 12px 16px;
        background: white;
        color: #303849;
        font-size: 14px;
        min-height: 44px;
    }
    button:hover:not(:disabled) {
        background: #f4f1fb;
        border-color: #a998d8;
    }
    .whatsapp-support {
        background: #f4faf7;
        border-color: #b9d8c8;
        color: #225c47;
    }
    .whatsapp-support:hover {
        background: #e8f5ef;
        border-color: #83bba2;
    }
    button:disabled {
        cursor: not-allowed;
        color: #939aa6;
        background: #f1f2f5;
    }
    .primary {
        background: #6550b8;
        color: white;
        border-color: #6550b8;
    }
    .primary:hover:not(:disabled) {
        background: #5743a4;
        color: white;
    }
    .selected {
        border-color: #775dc7 !important;
        background: #f2eefb !important;
        color: #58419d !important;
    }
    .product-modes {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
    }
    .product-modes button {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        padding: 20px;
        text-align: left;
        gap: 10px;
    }
    .product-modes strong {
        font-size: 18px;
    }
    .product-modes span {
        font-size: 13px;
        color: #687181;
    }
    .product-modes b {
        margin-top: auto;
        font-size: 23px;
    }
    .months,
    .daily-month {
        display: grid;
        gap: 10px;
    }
    .months {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: start;
    }
    .daily-times {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
    }
    .months button {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        gap: 6px;
    }
    .months span {
        font-size: 12px;
    }
    .daily-times button {
        padding-inline: 6px;
        align-items: center;
        text-align: center;
    }
    .daily-times span {
        font-size: 11px;
    }
    @media (max-width: 600px) {
        .months {
            grid-template-columns: 1fr;
        }
    }
    .hint {
        font-size: 13px;
        line-height: 1.7;
        margin: 10px 0 14px;
    }
    .month-options {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
    }
    .month-options button {
        font-size: 13px;
        padding: 10px;
        justify-content: flex-start;
        gap: 6px;
    }
    .month-options button > span:last-child {
        margin-left: auto;
        font-size: 12px;
        white-space: nowrap;
    }
    .status-dot {
        width: 6px;
        height: 6px;
        background: #3f9377;
        border-radius: 50%;
        flex-shrink: 0;
    }
    .status-dot.unavailable {
        background: #b58a58;
    }
    .schedule {
        display: grid;
        grid-template-columns: 60px repeat(3, 1fr);
        gap: 8px;
        align-items: center;
    }
    .schedule > strong {
        font-size: 13px;
        text-align: center;
        padding-bottom: 5px;
    }
    .day {
        font-size: 14px;
        text-transform: capitalize;
    }
    .schedule button {
        height: 43px;
        padding: 8px;
    }
    .membership-choice {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 24px;
        border-top: 1px solid #e4e7ed;
        padding-top: 20px;
        font-size: 13px;
    }
    .membership-choice span {
        flex: 1;
    }
    .membership-choice small,
    .cart-item small {
        display: block;
        font-size: 12px;
        color: #758090;
        margin-top: 5px;
    }
    .membership-choice .inline-price b {
        color: #388069;
    }
    input[type="checkbox"] {
        accent-color: #6550b8;
        width: 16px;
        height: 16px;
        flex-shrink: 0;
    }
    .cart-item {
        display: flex;
        gap: 10px;
        align-items: start;
        flex-wrap: wrap;
        border-bottom: 1px solid #e6e9ef;
        padding: 14px 0;
    }
    .cart-item > div {
        flex: 1;
    }
    .cart-item strong {
        font-size: 14px;
        line-height: 1.6;
        text-transform: capitalize;
    }
    .icon-button {
        padding: 6px;
        min-height: 32px;
    }
    .fifth {
        width: 100%;
        font-size: 13px;
        display: flex;
        gap: 8px;
        align-items: center;
    }
    .summary-row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        font-size: 14px;
        padding: 10px 0;
        line-height: 1.5;
    }
    .total {
        border-top: 1px solid #e0e4eb;
        margin-top: 12px;
        padding-top: 18px;
        font-size: 18px;
    }
    .cart > .primary {
        width: 100%;
        margin-top: 16px;
    }
    .business-form,
    .payment {
        max-width: 720px;
        margin: auto;
    }
    .business-form label {
        display: flex;
        flex-direction: column;
        gap: 9px;
        font-size: 14px;
        font-weight: 500;
        margin-bottom: 20px;
    }
    .business-form input {
        border: 1px solid #d7dce5;
        border-radius: 5px;
        padding: 12px;
        font-size: 16px;
        min-height: 46px;
        background: white;
        color: #202637;
    }
    .business-form small {
        font-size: 12px;
        color: #687181;
        font-weight: 400;
    }
    .form-actions {
        display: flex;
        justify-content: space-between;
        gap: 14px;
        margin-top: 24px;
    }
    .error,
    .field-error {
        color: #9f3434 !important;
        font-size: 14px;
    }
    .error {
        padding: 16px;
        background: #fff0f0;
        border: 1px solid #efcbcb;
        border-radius: 6px;
        margin-bottom: 20px;
    }
    .discount {
        color: #288163;
    }
    .payment {
        text-align: center;
    }
    .payment-symbol {
        width: 64px;
        height: 64px;
        background: #eeeafa;
        color: #6550b8;
        margin: 0 auto 20px;
        display: grid;
        place-items: center;
        border-radius: 50%;
    }
    .payment p {
        font-size: 15px;
        margin: 16px 0;
    }
    .payment-total {
        font-size: 32px;
    }
    .payment > a {
        display: inline-block;
        color: #6550b8;
        margin-top: 20px;
        font-size: 15px;
    }
    a:focus-visible,
    button:focus-visible,
    input:focus-visible {
        outline: 2px solid #6550b8;
        outline-offset: 3px;
    }
    .review-main {
        display: flex;
        flex-direction: column;
        gap: 20px;
        min-width: 0;
    }
    .review-section-title {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        margin-bottom: 8px;
    }
    .review-section-title h2 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 !important;
        font-size: 18px;
    }
    .review-section-title h2 > span {
        font: 500 13px Inter;
        color: #778090;
        margin-left: 2px;
    }
    .edit-link {
        border: 0;
        background: transparent;
        padding: 6px 0;
        min-height: 36px;
        font-size: 13px;
        color: #6550b8;
        white-space: nowrap;
    }
    .review-booking {
        display: flex;
        align-items: flex-start;
        gap: 14px;
        padding: 22px 0;
        border-bottom: 1px solid #e8ebf0;
    }
    .review-booking:last-child {
        border-bottom: 0;
        padding-bottom: 0;
    }
    .booking-icon {
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        border: 1px solid #e2e5ed;
        background: #f7f8fb;
        border-radius: 6px;
        color: #6d60a3;
    }
    .booking-content {
        flex: 1;
        min-width: 0;
    }
    .booking-title {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
    }
    .booking-title h3 {
        font: 600 15px/1.5 Inter;
        margin: 0;
    }
    .booking-title > strong {
        font-size: 16px;
        white-space: nowrap;
    }
    .booking-content > p {
        font-size: 13px;
        line-height: 1.7;
        margin: 5px 0 12px;
        text-transform: capitalize;
    }
    .item-breakdown {
        display: flex;
        flex-direction: column;
        gap: 7px;
        font-size: 13px;
        color: #7b8392;
    }
    .item-breakdown span {
        display: flex;
        justify-content: space-between;
        gap: 10px;
    }
    .item-breakdown b {
        font-weight: 500;
        white-space: nowrap;
    }
    .business-review dl {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 22px 18px;
        margin-top: 20px;
    }
    .business-review dt {
        font-size: 12px;
        color: #7b8392;
        margin-bottom: 7px;
    }
    .business-review dd {
        font-size: 14px;
        line-height: 1.6;
        margin: 0;
        overflow-wrap: anywhere;
    }
    .review-payment {
        position: sticky;
        top: 24px;
    }
    .review-payable {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid #e4e7ed;
        margin: 16px 0 24px;
        padding-top: 22px;
        gap: 12px;
    }
    .review-payable > span {
        font-size: 15px;
    }
    .review-payable strong {
        font-size: 28px;
        letter-spacing: -0.7px;
    }
    .checkout-pay {
        width: 100%;
        justify-content: space-between;
        min-height: 48px;
    }
    .checkout-pay img {
        width: 100px;
        height: auto;
        filter: brightness(0) invert(1);
    }
    .checkout-pay {
        margin-bottom: 20px;
    }
    .simulation-note {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        border-top: 1px solid #e8ebf0;
        padding-top: 16px;
        color: #838a98;
    }
    .simulation-note :global(svg) {
        flex-shrink: 0;
        margin-top: 2px;
    }
    .simulation-note p,
    .availability-note {
        font-size: 12px;
        line-height: 1.7;
        margin: 0;
    }
    .availability-note {
        margin-top: 12px;
    }
    @media (max-width: 767px) {
        .review-payment {
            position: static;
        }
        .review-main {
            gap: 18px;
        }
        .review-section-title h2 {
            font-size: 16px;
        }
        .review-section-title {
            gap: 8px;
        }
        .review-booking {
            gap: 10px;
        }
        .booking-icon {
            width: 32px;
            height: 32px;
        }
        .booking-title {
            flex-wrap: wrap;
            gap: 4px;
        }
        .booking-title h3 {
            font-size: 14px;
        }
        .booking-title > strong {
            font-size: 15px;
        }
        .business-review dl {
            grid-template-columns: 1fr;
            gap: 16px;
        }
        .review-section-title .edit-link {
            font-size: 12px;
        }
        .checkout-container {
            padding: 22px 16px 40px;
        }
        .progress {
            gap: 8px;
            margin-bottom: 28px;
        }
        .progress li {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
            font-size: 12px;
        }
        .progress b {
            font-weight: 500;
        }
        .checkout-columns {
            grid-template-columns: 1fr;
            gap: 18px;
        }
        .panel {
            padding: 20px;
        }
        .checkout-heading h1 {
            font-size: 27px;
        }
        .product-modes {
            gap: 10px;
        }
        .product-modes button {
            padding: 14px;
            gap: 8px;
        }
        .product-modes strong {
            font-size: 15px;
        }
        .product-modes b {
            font-size: 21px;
        }
        .month-options {
            grid-template-columns: 1fr;
        }
        .month-options button {
            font-size: 14px;
        }
        .month-options button > span:last-child {
            font-size: 13px;
        }
        .schedule {
            grid-template-columns: 42px repeat(3, 1fr);
            gap: 7px;
        }
        .membership-choice {
            flex-wrap: wrap;
        }
        .summary-row {
            font-size: 13px;
        }
        .total {
            font-size: 18px;
        }
    }

    /* Quiet motion with no animated layout dimensions. */
    .checkout-heading {
        animation: checkout-reveal 0.32s ease-out both;
    }
    .panel {
        animation: checkout-reveal 0.38s ease-out both;
    }
    .checkout-columns > .panel:last-child {
        animation-delay: 0.06s;
    }
    .progress li,
    .progress li > span {
        transition:
            color 0.2s ease,
            background-color 0.2s ease,
            border-color 0.2s ease;
    }
    button {
        transition:
            background-color 0.18s ease,
            border-color 0.18s ease,
            box-shadow 0.18s ease,
            transform 0.18s ease;
    }
    button:active:not(:disabled) {
        transform: scale(0.98);
    }
    .primary:hover:not(:disabled) {
        box-shadow: 0 4px 12px #6550b81c;
        transform: translateY(-1px);
    }
    .schedule button.selected {
        animation: slot-selected 0.22s ease-out;
    }
    .cart-item,
    .review-booking {
        animation: checkout-reveal 0.25s ease-out both;
    }
    .business-form input {
        transition:
            border-color 0.18s ease,
            box-shadow 0.18s ease;
        font-size: 16px;
    }
    .business-form input:focus {
        border-color: #8874c9;
        box-shadow: 0 0 0 3px #6550b80c;
    }
    .payment-symbol {
        animation: checkout-reveal 0.4s ease-out both;
    }
    .month-options {
        grid-template-columns: 1fr;
    }
    .month-options button {
        min-height: 48px;
    }
    .schedule button {
        min-height: 46px;
    }
    .checkout-pay {
        gap: 10px;
        flex-wrap: wrap;
    }
    .review-section-title {
        flex-wrap: wrap;
    }
    .booking-title,
    .summary-row {
        overflow-wrap: anywhere;
    }
    .checkout-columns > *,
    .booking-content {
        min-width: 0;
    }
    @keyframes checkout-reveal {
        from {
            opacity: 0;
            transform: translateY(8px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    @keyframes slot-selected {
        from {
            transform: scale(0.96);
        }
        to {
            transform: scale(1);
        }
    }
    @media (max-width: 767px) {
        .product-modes strong {
            font-size: 15px;
            line-height: 1.4;
        }
        .product-modes span {
            font-size: 12px;
            line-height: 1.4;
        }
        .progress li {
            font-size: 11px;
            line-height: 1.4;
        }
        .membership-choice {
            line-height: 1.6;
        }
        .checkout-pay {
            font-size: 14px;
        }
        .checkout-pay img {
            width: 90px;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .checkout-heading,
        .panel,
        .cart-item,
        .review-booking,
        .payment-symbol,
        .schedule button.selected {
            animation: none;
        }
        button,
        .progress li,
        .progress li > span,
        .business-form input {
            transition: none;
        }
        button:active:not(:disabled),
        .primary:hover:not(:disabled) {
            transform: none;
        }
    }

    /* A common visual language: violet for weekly, blue for monthly, green for membership. */
    .panel {
        border-color: #dfe3ed;
        box-shadow: 0 5px 22px #283b5a06;
    }
    .product-modes button {
        --product-accent: #7154ba;
        --product-tint: #f1ecfa;
        --product-border: #d9cbed;
        position: relative;
        padding: 20px;
        gap: 14px;
        min-height: 250px;
        justify-content: space-between;
        border: 1px solid var(--product-border);
        background: #fdfcfe;
    }
    .product-modes button.monthly-mode {
        --product-accent: #3475bd;
        --product-tint: #eaf2fc;
        --product-border: #c8dcef;
        background: #fbfdff;
    }
    .product-modes button:hover {
        border-color: var(--product-accent);
        background: var(--product-tint);
        box-shadow: 0 5px 16px #283b5a09;
        transform: translateY(-2px);
    }
    .product-modes button.selected {
        background: var(--product-tint) !important;
        border-color: var(--product-accent) !important;
        color: #262b40 !important;
        box-shadow: 0 0 0 1px var(--product-accent);
    }
    .product-modes .product-top {
        display: flex;
        width: 100%;
        justify-content: space-between;
        align-items: center;
    }
    .product-modes .product-icon {
        display: grid;
        place-items: center;
        width: 42px;
        height: 42px;
        background: white;
        color: var(--product-accent);
        border: 1px solid var(--product-border);
        border-radius: 8px;
    }
    .product-modes .mode-indicator {
        display: grid;
        place-items: center;
        width: 19px;
        height: 19px;
        border-radius: 50%;
        border: 1px solid var(--product-border);
        background: #fff;
    }
    .product-modes .selected .mode-indicator {
        background: var(--product-accent);
        border-color: var(--product-accent);
        color: white;
    }
    .product-modes .product-copy {
        display: flex;
        flex-direction: column;
        gap: 5px;
        width: 100%;
        color: #303849;
    }
    .product-modes .product-copy strong {
        font-size: 18px;
        line-height: 1.3;
    }
    .product-modes .product-copy > span {
        font-size: 13px;
        color: #687181;
        line-height: 1.5;
    }
    .product-modes .schedule-art {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 4px;
        width: 100%;
        max-width: 185px;
        padding: 9px;
        border: 1px solid var(--product-border);
        border-radius: 5px;
        background: #ffffffa6;
    }
    .schedule-art i {
        height: 7px;
        border-radius: 2px;
        background: #e5e7ef;
    }
    .schedule-art i.filled {
        background: var(--product-accent);
        opacity: 0.7;
        transition:
            opacity 0.2s ease,
            transform 0.2s ease;
    }
    .product-modes button:hover .schedule-art i.filled {
        opacity: 1;
        transform: scaleY(1.12);
    }
    .product-modes .product-bottom {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        margin-top: auto;
        padding-top: 12px;
        border-top: 1px solid var(--product-border);
    }
    .product-modes .product-bottom b {
        font-size: 23px;
        letter-spacing: -0.6px;
        margin: 0;
        color: #28304a;
    }
    .product-modes .product-bottom > span {
        font-size: 11px;
        color: #687181;
    }

    .cart .total,
    .review-payable {
        background: #f6f3fb;
        border: 1px solid #e6dff2;
        border-radius: 6px;
        padding: 16px;
        margin-top: 20px;
    }
    .cart-item {
        border: 1px solid #e8e4f0;
        border-radius: 5px;
        padding: 14px;
        margin-top: 12px;
        background: #fdfcfe;
    }
    .membership-choice {
        border: 1px solid #d6e7df;
        background: #f4faf7;
        border-radius: 6px;
        padding: 16px;
        margin-top: 24px;
    }
    .schedule button:not(:disabled) {
        border-color: #e0d8ee;
        background: #fcfbfe;
    }
    .schedule button.selected {
        background: #eee7fa !important;
        border-color: #9678c6 !important;
        box-shadow: inset 0 0 0 1px #9678c6;
    }

    .months button:not(:disabled) {
        background: #fbfdff;
    }
    .booking-icon {
        color: #7154ba;
        background: #f1ecfa;
        border-color: #e3d9f1;
    }
    .booking-icon.monthly-icon {
        color: #3475bd;
        background: #eaf2fc;
        border-color: #d5e4f5;
    }
    .booking-icon.community-icon-light {
        color: #338268;
        background: #eef8f3;
        border-color: #d6e7df;
    }

    @media (max-width: 767px) {
        .product-modes {
            gap: 12px;
        }
        .product-modes button {
            padding: 13px;
            gap: 12px;
        }
        .product-modes .product-icon {
            width: 36px;
            height: 36px;
        }
        .product-modes .product-copy strong {
            font-size: 15px;
        }
        .product-modes .product-copy > span {
            font-size: 12px;
        }
        .product-modes .product-bottom {
            gap: 4px;
            padding-top: 10px;
        }
        .product-modes .product-bottom b {
            font-size: 21px;
        }
        .product-modes .schedule-art {
            padding: 7px;
            gap: 3px;
        }
        .schedule-art i {
            height: 6px;
        }
        .membership-choice {
            padding: 13px;
        }
        .cart .total,
        .review-payable {
            padding: 14px;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .product-modes button:hover,
        .product-modes button:hover .schedule-art i.filled {
            transform: none;
        }
        .schedule-art i.filled {
            transition: none;
        }
    }

    .estimate-status {
        min-height: 24px;
        font-size: 12px;
        color: #687181;
    }
    .fifth-options {
        margin-top: 24px;
        border-top: 1px solid #e4e7ed;
        padding-top: 8px;
    }
    .fifth-options .fifth {
        align-items: flex-start;
        margin-top: 14px;
        padding: 14px;
        background: #f8f6fc;
        border: 1px solid #e6dff2;
        border-radius: 6px;
    }
    .fifth strong {
        font-size: 12px;
        text-transform: capitalize;
        line-height: 1.6;
    }
    .fifth small {
        display: block;
        font-size: 12px;
        margin-top: 5px;
    }
    .inline-price {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
    }
    s {
        font-size: 12px;
        color: #818997;
        font-weight: 400;
    }
    .summary-price {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 13px;
        min-height: 22px;
    }
    .summary-price > span {
        display: flex;
        justify-content: space-between;
        gap: 10px;
    }
    .total b {
        font-size: 25px;
        white-space: nowrap;
    }
    .pricing-update {
        grid-column: 1/-1;
        padding: 14px;
        border: 1px solid #dfd5f0;
        background: #f6f3fb;
        font-size: 14px;
    }
</style>
