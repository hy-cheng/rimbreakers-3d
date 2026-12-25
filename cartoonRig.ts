import { legacyEffects } from './legacyEffects';
import { openChest, closeChest, paintSwing, drawsSwing } from './2d/runVisibility';
import { freeStride as hasFreeStride } from './2d/armSpace';
import { study } from './2d/courtStyles/bridge';
import { finishingStep, strideTransfer, strideShoulders } from './2d/strideTransfer';
import { soraiaExposure } from './2d/soraiaKit';
import { nearCatchArm, receiveFlow } from './2d/receiveFlow';
import { receiveBase } from './2d/moves/receiveBase';
import { meetPass } from './2d/moves/meetPass';
import { exchangeFinishArms, finishArms, rearReach } from './2d/moves/finishArms';
import { catchShoulderLight } from './2d/shoulderInk';
import { runningPickup } from './2d/runningPickup';
import { courtGaze } from './2d/courtGaze';
import { receiveFacing, receiveFeet, receivePlant as incomingPlant, watchOverShoulder } from './2d/receiveTurn';
import { wrapStep } from './2d/moves/wrapStep';
import { receiveRetreat } from './2d/moves/handleWeight';
import { closeoutPaint, contestStride } from './2d/contestStride';
import { returnStep, turnThrough } from './2d/turnThrough';
import { takeoffBase } from './2d/moves/takeoffBase';
import { backpedalLook } from './2d/backpedalLook';
import { shoulderHeading, advancePaintTurn, type PaintTurn } from './2d/shoulderHeading';
import { blockedFall, rememberBlockedFeet } from './2d/blockedFall';
import { silhouetteShade } from './2d/figureInk';
import { spinPose, spinArms, settleSpin } from './2d/moves/spin';
import { baseballSocket, recordThrowWrist, setReceiver } from './2d/baseball';
import { teamUniform, type Uniform } from './2d/teamUniform';
import { animePass, arenaShadows, animeHero } from './2d/trio';
import { screenFootwork } from './2d/screenFootwork';
import { screenTurn } from './2d/screenTurn';
import { stopVictim } from './2d/stopVictim';
import { drawStopImpact, rememberStopHead } from './2d/stopImpact';
import { lastInboundGrip, rememberStopEntry } from './2d/ball';
import { noFlyZone, swatExit, repeatedSwatExit } from './2d/noFlyZone';
import { behindScreenJumper, screenJumper } from './2d/screenJumper';
import { postPlay } from './2d/postPlay';
import { postContact, absorbPost, postFloor } from './2d/postContact';
import { postBalance } from './2d/postBalance';
import { screenWeight } from './2d/screenWeight';
import { postBend, postTurn } from './2d/postTurn';
import { scoreStep } from './2d/scoreStep';
import { blockedDescent } from './2d/blockedDescent';
import { ordinarySwat, swatActor } from './2d/shotSwat';
import { scoreLanding } from './2d/scoreLanding';
import { scoreReach } from './2d/scoreReach';
import { holdPostThrow, postPass, postSupport } from './2d/moves/postPass';
import { firstStep } from './2d/firstStep';
import { aerialSecure } from './2d/aerialSecure';
import { settleFirstStep } from './2d/settleFirstStep';
import { pokeRecovery } from './2d/pokeRecovery';
import { drawMotionInk } from './2d/motionInk';
import { followThrough } from './2d/followThrough';
import { ballExposure } from './2d/ballExposure';
import { articulate, type Spine } from './2d/articulation';
import { strideFlow, stridePelvis } from './2d/strideFlow';
import { profileArm } from './2d/profileSockets';
import { repeatMovingDribble, movingDribble, rearShield } from './2d/movingDribble';
import { offBallRun, runRate, strideInterval, incomingStride, type StrideClock } from './2d/offBallRun';
import { forwardStride, runDepth } from './2d/forwardStride';
import { runShoe } from './2d/runShoe';
import { offBallArms } from './2d/offBallArms';
import { onBallRun } from './2d/onBallRun';
import { skillForm } from './2d/skillForm';
import { EWebAction, MatchState, PlayerState, PlayPhase, WebActionFlags } from '../sim/types';
import type { CourtCamera, ProjectedPoint } from './court';
import { driveTell, gatherBeats, orbitalShot } from './abilities';
import { jumperView, ordinaryJumper, rememberJumperBounce } from './2d/ordinaryJumper';
import { refineDefense, holdDefenseFacing } from './2d/flyBy';
import { guardRecovery, type RecoveryPlant } from './2d/guardRecovery';
import { minaGuardPivot } from './2d/minaGuardPivot';
import { passTurn } from './2d/passTurn';
import { overrun } from './2d/overrun';
import { handleArms as ultimateArms, ultimateHandle } from './2d/ultimateHandle';
import { plantRelay, relayLoad } from './2d/relayLoad';
import { ultimateSteps } from './2d/ultimateSteps';
import { helixArms, helixAttached, helixPose, isHelix } from './2d/doubleHelix';
import { brakeSprint, settleSprintArms } from './2d/sprintEntry';
import { helixRecovery } from './2d/helixRecovery';
import { airChain, finishAirChain, lobTuck } from './2d/airChain';
import { dribbleStop } from './2d/dribbleStop';
import { poseLob } from './2d/ultLobs';
import { looseBallRecovery } from './2d/looseBallRecovery';
import { fumbleFloor, valFumble } from './2d/valFumble';
import { valBalance } from './2d/valBalance';
import { lowRecoveryPoint, lowRecoveryPose } from './2d/lowRecovery';
import { deflectionPose, deflectionHand, deflectionFar } from './2d/deflectionPickup';
import { pressureCarry } from './2d/pressureCarry';
import { holdStagger, staggerPlant, staggerReturn, type Stagger } from './2d/staggerReturn';
import { heldStunExit, startStunExit, type StunExit } from './2d/stunExit';
import { postReaction } from './2d/postReaction';
import { callTarget, type CallLayer } from './2d/callTarget';
import { anchorCall } from './2d/callPlant';
import { euroPlant, type EuroPlant } from './2d/euroPlant';
import { highReleasePlant } from './2d/highReleasePlant';
import { landStep } from './2d/landStep';
import { jumpRunout } from './2d/jumpRunout';
import { profileDeparture } from './2d/profileDeparture';
import { shortTarget } from './2d/shortTarget';
import { movingCatch } from './2d/movingCatch';
import { lowBounce } from './2d/lowBounce';
import { carryToChest } from './2d/carryToChest';
import { cutOffer } from './2d/cutOffer';
import { crossReceive, repeatDrop } from './2d/receiveDrop';
import { minaLanding, minaPushOff } from './2d/minaLanding';
import type { BodyLayer, Quarter } from './2d/illustratedVal';
import { liftPocket } from './2d/moves/preThrow';
import { followGather } from './2d/moves/shortBounce';
import { followBounce, bounceArrival } from './2d/moves/directBounce';
import { tipDeflect } from './2d/passTip';
import { daniTurn } from './2d/daniTurn';
import { firstBounce } from './2d/firstBounce';
import { returnToSet } from './2d/returnToSet';
import { returnCut } from './2d/returnCut';
import { returnRun } from './2d/returnRun';
import { receiveBehind, receivePlant } from './2d/receiveBehind';
import { swipeLayer } from './2d/swipeRecovery';
import { jumpPassRecovery } from './2d/jumpPassRecovery';
import { pumpStep } from './2d/pumpStep';
import { pumpStance } from './2d/legContinuity';
import { threatRetreat } from './2d/threatRetreat';
import { threatExit } from './2d/threatExit';
import { settleJab } from './2d/settleJab';
import { inboundPivot } from './2d/inboundPivot';
import { reboundHands, type ReboundHands } from './2d/reboundTurn';
import { cutRoute, holdResetFacing, resetAndCut } from './2d/resetAndCut';
import { heldInbound, inboundTarget, offerLow } from './2d/inboundTarget';
import { offerMina, takeMina, plantMina } from './2d/minaReturn';
import { boardPickup } from './2d/secondBoard';
import { orbitalSupport } from './2d/orbitalSupport';
import { returnSupport, trackInboundReturn } from './2d/inboundReturn';
import { whipHands, whipSeat } from './2d/whipCatch';
import { catchReturn, offerReturn, rememberReturn } from './2d/returnCatch';
import { putbackDrop, guideRelease, putbackRise } from './2d/putbackDrop';
import { putbackTuck } from './2d/putbackTuck';
import { Ctx, clamp, oval, star } from './2d/ink';
import { knockdown, trackAlertHead } from './2d/actionAlerts';
import { applyDunk, carryPosterStride, dunkArms, dunkFollowThrough, dunkFrame, ease, sample } from './2d/dunks/playback';
import { dunkDescent } from './2d/dunks/descent';
import { braceDunkLanding } from './2d/dunkLanding';
import { rimLip } from './3d/goalImpact';
import { elbow } from './2d/dunks/mechanics.mjs';
import { bindGrip, rememberHook, broadcastPutback, farOrbit, handlePath, orbitalCatch, orbitalGrip, reachRelay, rimOffset } from './2d/ball';
import { postEscape } from './2d/postEscape';
import { postDribble, postPalm } from './2d/postDribble';
import { postBounce } from './2d/postBounce';
import { illustratedMotion } from './2d/illustratedMotion';
import { watchStripExit, stripExit } from './2d/stripExit';
import { stripMotion } from './2d/stripMotion';
import { catchShot } from './2d/catchShot';
import { shieldTurn, shielded } from './2d/shieldTurn';
import { deliveryPose, farReturn, quickReturn, settleDelivery } from './2d/moves/delivery';
import { farBaseball } from './2d/moves/longPass';
import { footworkPose } from './2d/moves/footwork';
import { betweenCue, betweenArms } from './2d/betweenTransfer';
import { betweenPass, markBetweenBase } from './2d/betweenBase';
import { adjustRearSole, carryOutletFeet, cutContact, footDirection, pushOffShoes, reverseShoes, splitShoes, trackFootwear } from './2d/illustratedFootwear';
import { posterFall } from './2d/posterFall';
import { rimDefender } from './2d/rimDefender';
import { posterBrace, posterTurn, turnFeet, type PosterEntry } from './2d/posterTurn';
import { crossingView, handleArms } from './2d/moves/handleArms';
import { crossArms, crossLoad } from './2d/moves/crossPlane';
import { crossoverBase } from './2d/crossoverBase';
import { handlePose } from './2d/moves/handles';
import { hookLift } from './2d/moves/jumpHook';
import { drawArchetypeDisc } from './2d/archetypeDisc';
import { Look, Mood, backHead, head, look } from './2d/cast';
import { Arm, Leg, Point, arm as vectorArm, leg, uniform } from './2d/body';
import { blendArm, blendPose, poseHz, type Action, type JointPose, type PoseBlend } from './2d/poseBlend';
import { beginArms, continuousArm } from './2d/armContinuity';
import { attackLoad, loadedLegs as legContinuity } from './2d/attackLoad';
import { dribbleShuffle } from './2d/dribblePlant';
import { retreatStride } from './2d/retreatStride';
import { carryThroughTurn, rememberCarryFlight } from './2d/carryThroughTurn';
import { dribbleHands } from './2d/dribbleHands';
import { hasDribbleSocket } from './2d/dribbleSocket';
import { quarterView, torsoQuarter, looseHair, illustratedArm, illustratedBody, illustratedHead, hasMotionRig, trimDaniLight } from './2d/illustratedVal';
import { headPose, preparePainting, hasPainting, paintLayer, splitLocks } from './2d/paintedRoster';
import { lengthCovers } from './2d/paintedPower';
import { rubyHair, type RubyHair } from './2d/rubyHair';
import { coverage, defensiveLook, defensiveStance, defenseRate } from './2d/defensiveStance';
import { blockMotion, seatBlock } from './2d/blockMotion';
import { absorbSwat, swatLanding } from './2d/swatLanding';
import { blockFirstStride, blockTurn, plantBlockTurn, rebaseBlock } from './2d/blockTurn';
import { denialExit, markDenialTurn, type Denial } from './2d/denialExit';
import { releaseContest } from './2d/contestExit';
import { valReach, cradle } from './2d/valReach';
import { minaCatch } from './2d/minaCatch';
import { amaraOffer, amaraPlant, amaraPush, trackAmaraOffer } from './2d/amaraCatch';
import { valReceive } from './2d/valReceive';
import { finishPhase, finishTake } from './2d/finishTake';
import { beginPickup, crossingScoop, finishRecovery, pickupGrip, putbackSeat, settleReverse } from './2d/finishPickup';
import { groundedOutlet } from './2d/groundedOutlet';
import { trackTom, loadTom, swingTom } from './2d/tomahawkPickup';
import { lateralSeat } from './2d/dunkSwat';
import { landingLegs, landingTurn } from './2d/landingTurn';
import { jumpReceipt } from './2d/jumpReceipt';
import { receiptStance } from './2d/receiptStance';
import { gatherLift } from './2d/gatherLift';
import { driveBounce } from './2d/driveBounce';
import { reboundOutlet } from './2d/reboundOutlet';
import { airborneOutlet } from './2d/airborneOutlet';
import { overheadPass } from './2d/overheadPass';
import { chestRelease } from './2d/moves/chestRelease';
import { layupPose } from './2d/moves/layupVariants';
import { actorOrigin, actorScale, attached, ballPoint, basketball, facing, viewMotion } from './2d/ball';
import { getHomeSpecialPose } from './2d/moves/homeSpecials';
import { getAwaySpecialPose } from './2d/moves/awaySpecials';
import { aloneInPaint, classifyBasketballMove, shouldRaiseDefenseHand } from './2d/moves/basketballMoves';
import { actionPose, isWebActionKey, type ActionPoseResult, type WebActionKey } from './2d/moves/actionPoses';

function isDelivery(id: EWebAction) {
  return id === EWebAction.PassChest || id === EWebAction.PassBounce || id === EWebAction.PassLob;
}

function action(p: PlayerState, s: MatchState, clip: WebActionKey | undefined, isolated: boolean): Action {
  const own = p.index === s.owner;
  if (isDelivery(p.actionId)) return p.actionFlags & WebActionFlags.ReleasePassed ? 'pass' : 'gather';
  if (clip === 'CatchBall') return 'catch';
  if (clip === 'ReboundGrab') return 'rebound';
  if (clip?.startsWith('Dunk_')) return 'dunk'; // Includes the landing after possession changes.
  if (p.down || p.stun) return 'stun';
  if (own && s.phase === PlayPhase.Dunk) return 'dunk';
  if (own && s.phase === PlayPhase.Shot &&
      (clip || p.z > 0.04 || orbitalGrip(s) || p.actionId === EWebAction.Jumper ||
       (EWebAction[p.actionId] === undefined && /Jumper|Layup|Fadeaway|Putback|Hook/.test(p.pose)))) return 'release';
  if (own && (s.phase === PlayPhase.Tell || p.hold || p.lay || (clip && s.phase === PlayPhase.Carry))) return 'gather';
  if (own && s.phase === PlayPhase.Pass) return 'pass';
  if (own && p.crossAge && s.phase === PlayPhase.Carry) return 'cross';
  if (own && s.phase === PlayPhase.Carry) return 'dribble';
  if (p.actionId === EWebAction.Contest) return shouldRaiseDefenseHand(p, s) ? 'contest' : 'guard';
  if (p.air || p.z > 0.09) return isolated ? 'guard' : 'block';
  if (p.reach) return 'swipe';
  if (p.palm && p.team !== s.team) return shouldRaiseDefenseHand(p, s) ? 'contest' : 'guard';
  if (p.stance || (p.team !== s.team && s.phase === PlayPhase.Carry &&
      (Math.hypot(p.vx, p.vy) < 2.5 || Math.hypot(p.x - s.ballX, p.y - s.ballY) < 3.8))) return 'guard';
  return Math.hypot(p.vx, p.vy) > 0.35 ? 'run' : 'idle';
}

const movingHair = new Set([
  'sina_taufa', 'defne_aksoy', 'ji_yeon_park', 'val_kovacs', 'roxy', 'kira', 'nour_el_sayed',
  'amara_okafor', 'luana_ferraz', 'soraia_vance', 'camille_laurent', 'nadege_pierre_louis',
  'malik', 'kenzo', 'dante', 'teo',
]);

export interface Pose extends JointPose, ReboundHands {
  paintTurn?: PaintTurn;
  shirtYaw?: number;
  profileSleeve?: boolean;
  driveBrace?: number;
  hipYaw?: number;
  shirtDir?: number;
  hipDir?: number;
  centerLook?: boolean;
  quarter?: Quarter;
  closeoutTurn?: number;
  sealRoot?: { x:number; y:number; left:number; right:number };
  wrapTurn?: number;
  wrapAge?: number;
  faceQuarter?: Quarter;
  deepTurn?: boolean;
  guardRoll?: number;
  guardExit?: number;
  armStride?: number;
  runPitch?: number;
  armRate?: number;
  turnLook?: { across: number; depth: number; frame: number; weight: number; open: number; reach: number; until: number };
  gaze?: { side: number; depth: number };
  spine?: Spine;
  turboWeight?: number;
  shutter?: { left: Leg; right: Leg; front: Arm; rear: Arm; exposure: number };
  boardTurn?: 'quarter' | 'profile';
  outletArms?: boolean;
  // The receive starts with two palms and ends in a one-hand downstroke.
  runCatch?: number;
  dribbleShoulder?: { from: number; weight: number; guard?: number };
  receiveLook?: { across: number; depth: number; frame: number; weight: number; history?: object };
  lowReception?: boolean;
  // Blend and limit the next stride in gait space, before frontal projection.
  gaitLegs?: { left: Leg; right: Leg };
  profileLegs?: { left: Leg; right: Leg };
  cutoffExit?: { time: number; began?: number };
  stagger?: Stagger;
  stunExit?: StunExit;
  scorePlant?: { cam: CourtCamera; x: number; y: number; t: number; owner: number; phase: number };
  rearClip?: boolean;
  recovery?: RecoveryPlant;
  passPivot?: number;
  passWalk?: boolean;
  postDepth?: 'front' | 'behind';
  hookDepth?: number;
  hookPivot?: { near: number; narrow: number };
  nearPickup?: boolean;
  keySide?: number;
  keyColor?: string;
  gripFrame?: number;
  heldPump?: boolean;
  pumpSeat?: number;
  grip?: ActionPoseResult['grip'];
  serial: number;
  clip?: WebActionKey;
  ballHand?: ActionPoseResult['ballHand'];
  dribbleSide?: -1 | 1;
  dribbleCurl?: number;
  isolated: boolean;
  illustrated?: string;
  wristTurn?: number;
  frontalJumper?: boolean;
  /** Actual shot pocket shared by the final arm fit and painted release. */
  shotPocket?: [number,number];
  liveGather?: boolean;
  liftSocket?: number;
  // Ball projection in this drawing's local coordinates, while both hands are set.
  heldRim?: { x: number; y: number; rx: number; ry: number };
  catchTurn?: boolean;
  square: boolean;
  profile: boolean;
  scale: number;
  x: number;
  y: number;
  squish: number;
  whip: number;
  curls?: RubyHair;
  rearNearLeg?: number;
  mood: Mood;
  action: Action;
  sprite?: Ctx;
  density: number;
  uniform?: Uniform;
  ballX?: number;
  ballY?: number;
}

// The ball handler has an independently moving arm behind the jersey and,
// on two-handed moves, another between the jersey and the head.
export interface ContactLayers {
  torso?: Ctx;
  head?: Ctx;
  separateHead?: boolean;
  splitLegs?: boolean;
  planted?: boolean;
}
export interface Motion extends CallLayer {
  burst?: number;
  cutAge?: number;
  lateralCut?: number;
  cutExit?: number;
  turboPhase?: number;
  turboUntil?: number;
  turboPressed?: boolean;
  euro?: EuroPlant;
  runPhase: number;
  stepClock?: StrideClock;
  approachPhase?: number;
  guardLoad?: number;
  pace: number;
  drive: number;
  id: string;
  team: number;
  time: number;
  tick: number;
  z: number;
  phase: number;
  landed: number;
  blockLanded?: number;
  risingBoard?: {cam:CourtCamera; mode:string; serial:number; dir:number; view:string; time:number; x:number; y:number; z:number; front:Arm; rear:Arm};
  drag: number;
  velocity: number;
  lastV: number;
  shocked: number;
  began: number;
  action: Action;
  pose?: Pose;
  blend?: PoseBlend;
  contestSince?: number;
  chaseSince?: number;
  denial?: Denial;
  posterDir?: number;
  posterEntry?: PosterEntry<Pose>;
  plant: number;
  wristMoved: boolean;
  contact?: ContactLayers;
  finishLayer?: Motion;
  escape?: { cam: CourtCamera; apply: ReturnType<typeof postEscape>; layer?: Motion };
}
const motions = new Map<number, Motion>();

function isLocomotion(move: Action) {
  return move === 'idle' || move === 'guard' || move === 'run';
}

function animate(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  // Live time stops on pause and rolls back on a new match.
  const cameraMode = cam.getCameraMode?.(), t = s.live,
    tick = Math.floor(t * poseHz),
    poster = !!(p.actionFlags & WebActionFlags.Poster),
    launched = poster && p.actionId === EWebAction.Down,
    // Knock grounds the paired blocker before the score changes Block to Down.
    // Brace on the first drawing. Only Down owns the launch arc and recovery.
    brace = posterBrace(p, s),
    flat = brace || launched || knockdown(p, s),
    key = brace || launched ? 'Posterized' : flat ? 'LaidOut' : EWebAction[p.actionId],
    clip = isWebActionKey(key) ? key : undefined,
    isolated = !flat && !isDelivery(p.actionId) && p.actionId !== EWebAction.AnkleBroken &&
      clip !== 'CatchBall' && s.phase !== PlayPhase.Inbound && s.phase !== PlayPhase.Final &&
      clip !== 'ReboundGrab' && aloneInPaint(p, s),
    receive = p.id === 'val_kovacs' ? valReceive(cam, s) : undefined,
    requested: Action = (p.index === s.owner && receive) ? receive.kind :
      p.index === s.owner && handlePath(cam, p, s) ? 'cross' : action(p, s, clip, isolated),
    finish = p.index === s.owner ? finishTake(cam, s) : undefined,
    finishing = !!finish && (clip === finish.actionId || clip === 'Layup_L' || clip === 'Layup_R'),
    { dir: facingDir, depth, across } = receiveFacing(cam, p, s, facing(cam, p, finishing ? s : undefined)),
    velocity = viewMotion(cam, p.vx, p.vy);
  let m = motions.get(p.index);
  if (m && (m.id !== p.id || m.team !== p.team || t < m.time || t - m.time > 0.4)) m = undefined;
  // Fall away from the pick. Hold the direction even if the screener rolls past.
  const partner = (flat || poster) && s.players[p.actionPartner];
  const toward = (partner && Math.sign(viewMotion(cam, partner.x - p.x, partner.y - p.y).across)) || facingDir;
  const driving = clip === 'TT_Go_L' || clip === 'TT_Go_R';
  const exitDir = driving && m?.pose?.clip === clip && m.pose.serial === p.actionSerial
    ? m.pose.dir : Math.abs(velocity.across) > .35 ? Math.sign(velocity.across)
    : Math.abs(across) > .35 ? facingDir : (depth > 0 ? -1 : 1) * (clip === 'TT_Go_L' ? -1 : 1);
  // A retreat can cross the guard radius several times in a single stride.
  // Commit to the chase only after two drawings clear it. A shot, steal,
  // change of possession or sudden turn away from the ball still wins now.
  const leaving = requested === 'run' && m?.action === 'guard' && p.team !== s.team &&
    s.phase === PlayPhase.Carry && (p.vx * p.faceX + p.vy * p.faceY < 2);
  const chaseSince = leaving ? m?.chaseSince ?? t : undefined;
  const stayLow = chaseSince !== undefined && t - chaseSince < 2 / poseHz;
  // Keep a head-on guard from mirroring every time the handler rocks across centre.
  const guardDir = (stayLow || requested === 'guard') && m?.pose?.action === 'guard' && Math.abs(across) < .32
    ? m.pose.dir : facingDir;
  const transfer = betweenCue(cam, s, p);
  const passingBetween = betweenPass(cam, p, s);
  const holdPass = isDelivery(p.actionId) && m?.pose && m.pose.view !== 'side' && Math.abs(depth) > .4 &&
    (p.actionAge < .2 || (transfer === 'push' && m.pose.view === 'back') || (m.pose.view === 'front' && holdPostThrow(cam, p, s)));
  // Keep the same arm raised if the rear camera crosses the facing axis
  // between drawings on the way down from a missed block.
  const holdBlock = requested === 'block' && m?.pose?.action === 'block' &&
    p.actionId === EWebAction.Block && p.actionSerial === m.pose.serial && p.z > .04 && p.z < m.z &&
    m.pose.view === 'back' && depth < -.26 && cameraMode === '2k' && !poster && !s.blocked && !s.ultimate;
  // Wait for a fresh drawing with both hands lowered before exchanging
  // sides. Flipping a cached follow-through also mirrors the jersey.
  const releaseFacing = p.actionId === EWebAction.Jumper && requested === 'release' &&
    m?.pose?.illustrated && m.pose.action === 'release' && m.pose.serial === p.actionSerial &&
    m.pose.view === 'back' && depth < -.33 && cameraMode === '2k' &&
    s.phase === PlayPhase.Shot && s.owner === p.index && !p.air && !p.z && !p.stun && !p.down &&
    !s.ultimate && !s.oop && t >= m.time && t - m.time <= .085 && p.actionAge >= .45 &&
    (tick === m.tick || (!s.blocked && !s.paused && !s.freeze && p.actionAge < .81));
  const initialDir = (holdPass || holdBlock || releaseFacing) && m?.pose ? m.pose.dir : driving ? exitDir : brace || launched ? m?.posterDir ?? toward :
    flat ? (m?.pose?.clip === 'LaidOut' ? m.pose.dir : toward) : guardDir;
  // Dani looks back at the receiver while stepping away. Use her travel on
  // this first rear walk so her glance cannot mirror a cached jersey and leg.
  const walkOut = p.id === 'dani_reyes' && p.actionId === EWebAction.Walk && requested === 'run' &&
    m?.pose?.illustrated && m.pose.view === 'back' && depth < -.42 && cameraMode === '2k' &&
    s.phase === PlayPhase.Carry && s.owner !== p.index && p.team === s.team &&
    !p.air && !p.z && !p.stun && !p.down && !s.ultimate && !s.oop && !s.blocked &&
    t >= m.time && t - m.time <= .085 && p.actionAge <= .14 &&
    ((m.pose.action === 'pass' && m.pose.special === 'PassChest' && m.pose.serial + 1 === p.actionSerial) ||
     (m.pose.serial === p.actionSerial && m.pose.passWalk)) &&
    Math.abs(velocity.across) > .32;
  if (!walkOut && m?.pose?.passWalk) m.pose.passWalk = false;
  // Debounce entry only. A lost threat immediately starts the return to guard.
  const contestSince = requested === 'contest' ? m?.contestSince ?? t : undefined;
  const shooter = s.players[s.owner];
  const attacking = s.phase === PlayPhase.Dunk || s.phase === PlayPhase.Shot || shooter?.lay || shooter?.hold;
  const move = stayLow || (!attacking && contestSince !== undefined && t - contestSince < .083) ? 'guard' : requested;
  // A small dead band prevents repeated flips during shallow cuts.
  // A glance at the glass should not change the planted stance width.
  const view = jumperView(cam,p,s,depth) ?? (clip === 'Putback' && m?.pose?.clip === clip && p.index === s.owner &&
    broadcastPutback(cam, p, s) ? m.pose.view :
    flat || driving ? 'side' : finishing ? (depth < -.34 ? 'back' : depth > .33 ? 'front' : 'side')
    : depth < (m?.pose?.view === 'back' ? -0.26 : -0.42)
    ? 'back' : depth > (m?.pose?.view === 'front' ? 0.25 : 0.41) ? 'front' : 'side');
  // Crossing the camera axis is not a hand change. Keep the rig's
  // handedness until the carrier actually turns into profile.
  const heldFacing = move === 'dribble' && (p.actionId === EWebAction.Dribble ||
      (view === 'back' && depth < -.94 && s.owner === p.index && cameraMode === '2k' && rearShield(p, s))) &&
    view !== 'side' && m?.pose?.view === view && m.pose.action === move &&
    m.pose.clip === clip && t - m.time <= .085 && !p.crossAge && !p.stun && !s.ultimate;
  const dir = heldFacing && m?.pose ? m.pose.dir : walkOut ? Math.sign(velocity.across) :
    p.id === 'camille_laurent' ? postTurn(cam, s, p, initialDir, depth, m?.pose) : initialDir;
  // Carry the rig's hysteretic profile decision into the between-legs path.
  if (s.owner === p.index && (p.pose.startsWith('OB_Between_') || p.crossAge))
    crossingView.set(p, { cam, live: s.live, view });
  const dragSpeed = velocity.across + (view === 'side' ? 0 : Math.abs(velocity.depth) * dir * 0.7);
  if (!m) {
    m = {
      id: p.id,
      team: p.team,
      time: t,
      tick: -1,
      z: p.z,
      phase: p.index * 1.6,
      runPhase: p.index * Math.PI,
      pace: Math.hypot(p.vx,p.vy),
      drive: 0,
      landed: -1,
      drag: 0,
      velocity: 0,
      lastV: dragSpeed,
      shocked: -1,
      began: t,
      action: move,
      plant: -Infinity,
      wristMoved: false,
    };
    motions.set(p.index, m);
  }
  // Capture the approach before the dunker and blocker meet at the rim.
  m.posterDir = poster ? m.posterDir ?? dir : undefined;
  // Stretch only the two flat floor keys. The slam and get-up keep their snap.
  const phase = brace ? 0 : !launched ? p.actionPhase :
    p.actionAge < .55 ? .46 * clamp(p.actionAge / .55) :
    p.down > .45 ? .46 + .32 * clamp((p.actionAge - .55) / 4) :
    1 - .22 * clamp(p.down / .45);
  m.contestSince = contestSince;
  m.chaseSince = chaseSince;
  const recoverDeny = denialExit(m, cam, p, s, move, view, dir);
  // A tap commits the animation only. A new press reverses the fade
  // from its current weight without restarting the stride or ball clock.
  const elapsed = clamp(t - m.time, 0, .1);
  const canBurst = (move === 'run' || move === 'dribble') && !p.stun && !p.down && !p.exhausted;
  const pressed = canBurst && p.sprinting;
  if (!canBurst) {
    m.turboPhase = 0;
    m.turboUntil = undefined;
    m.turboPressed = false;
  } else if (!s.paused && !s.freeze) {
    if (pressed && !m.turboPressed) m.turboUntil = t + .22;
    m.turboPressed = pressed;
    const rise = pressed ? elapsed : clamp((m.turboUntil ?? -Infinity) - m.time, 0, elapsed);
    m.turboPhase = clamp(Math.min(1, (m.turboPhase ?? 0) + rise / .15) - (elapsed - rise) / .20);
  }
  const turboWeight = ease(m.turboPhase ?? 0);
  const dt = clamp(t - m.time, 0, 0.05),
    speed = Math.hypot(p.vx, p.vy);
  const landed = m.z > 0.04 && p.z <= 0.04;
  if (landed) m.landed = t;
  if (landed && m.action === 'block' && !poster) m.blockLanded = t;
  if (move !== m.action) {
    m.action = move;
    m.began = t;
  }
  if (
    s.phase === PlayPhase.Dunk &&
    s.owner !== p.index &&
    s.team !== p.team &&
    Math.hypot(s.ballX - p.x, s.ballY - p.y) < 2.4
  )
    m.shocked = t + 0.48;
  const featured = animeHero(p.id);
  // Keep the supporting foot in phase through catches and changes of possession.
  // Accumulate travel every update, even while the 15 Hz drawing is held.
  const playerSize = actorScale(p), lastSpeed = m.pace;
  const pace = (speed + lastSpeed) * .5;
  const defending = move === 'guard' && p.team !== s.team;
  // The layup clock can advance very slowly while closing on the basket.
  // Keep the approach on the running clock until the final plant.
  const approach = move === 'gather' && s.phase === PlayPhase.Carry &&
    !s.ultimate && !p.air && !p.down && !p.stun && p.z <= .04 && p.lay > 0 && p.lay < .18 &&
    (p.actionId === EWebAction.Layup_L || p.actionId === EWebAction.Layup_R);
  const stepClock = m.stepClock ??= {};
  const walking = strideInterval(stepClock, p.x, p.y, p.vx, p.vy, pace, dt);
  m.approachPhase = approach ? (m.approachPhase ?? m.runPhase) + walking * runRate(pace, false, playerSize) : undefined;
  const read = (defending || move === 'run') ? coverage(p,s) : undefined;
  // The ball handler can change sides while the defender's feet stay put.
  // Release the crouch on the same clock before returning to idle sampling.
  m.guardLoad = guardLoad(defending, read, m.guardLoad, dt);
  const stiff = (move === 'run' || move === 'dribble') && skillForm(p).stiff;
  if (move === 'run' || move === 'dribble' || move === 'cross' || move === 'catch' || move === 'pass' || defending) {
    m.runPhase += walking * (defending ? defenseRate(pace, playerSize, read?.relaxed) : runRate(pace, stiff, playerSize));
  }
  m.drive = m.drive * Math.exp(-dt * 9) + speed - m.pace;
  m.pace = speed;
  m.phase += dt * (speed > 0.35 ? clamp(speed * 2.6 + 5, 8, 19) : 0);
  // Damped angular spring. Changes of direction impart a kick before the fabric settles.
  m.velocity += ((dragSpeed * 0.06 - m.drag) * 155 - 15 * m.velocity) * dt + (dragSpeed - m.lastV) * 0.65 - (p.z - m.z) * 7;
  m.drag = clamp(m.drag + dt * m.velocity, -0.68, 0.68);
  m.time = t;
  m.lastV = dragSpeed;
  const ascending = p.z > m.z;
  m.z = p.z;
  const pos = actorOrigin(cam, p, s),
    scale = pos.scale * playerSize;
  const priorLift = putbackDrop(cam,p,s,m.pose);
  pos.y -= scale * (priorLift || secondLift(cam,p,s,scale));
  // Only locomotion uses shutter trails. Other live actions still need the
  // current joint sample, including the first approach to a catch or contest.
  const moving = move === 'dribble' || move === 'cross' || move === 'run' ||
    (move === 'guard' && speed > .35);
  // A stopped root can still be absorbing the landing on a moving ankle.
  const heldStance = (move === 'idle' || move === 'guard') && !m.guardLoad && speed <= .35 && t - m.landed >= .24 &&
    !p.air && !p.z && !p.reach && !p.palm &&
    (p.actionId === EWebAction.Idle || p.actionId === EWebAction.GuardStance ||
      p.actionId === EWebAction.DenyStance);
  // Keep tick at 15 Hz for authored contact keys, blinks and idle paint.
  // Interpolate from live time before the wrist and foot solvers run.
  const post = postContact(p, s, cam, pos);
  const pivot = m.pose?.turnLook;
  const rotating = pivot && (Math.abs(pivot.across*depth - pivot.depth*across) > .03 ||
    pivot.across*across + pivot.depth*depth < .9);
  const advancePose = dt > 0 && (!heldStance || rotating || m.blend !== undefined || !!post || finishingStep(cam, p, t));
  const gripFrame = clip === 'HookShot' || clip?.startsWith('TT_') ||
    (clip === 'Fadeaway' && s.phase === PlayPhase.Carry) ? Math.floor(t * poseHz * 2) : undefined;
  if (m.pose?.scorePlant && (m.pose.scorePlant.cam !== cam || cameraMode !== 'sideline' ||
      m.pose.scorePlant.owner !== s.owner || s.phase !== PlayPhase.Inbound || p.stun || p.down || p.air || s.ultimate)) {
    if (m.pose.scorePlant.phase && m.pose.profileLegs) {
      // A camera or possession change can interrupt a held drawing. Restore
      // the stride without advancing its clock or resampling the upper body.
      m.pose.left = m.pose.profileLegs.left;
      m.pose.right = m.pose.profileLegs.right;
      m.pose.profileLegs = undefined;
      m.pose.density = 0;
    }
    m.pose.scorePlant = undefined;
  }
  // Returning to 2K mid-drawing can mirror a cached side jersey. Paint
  // the rear view once without advancing the next scheduled pose.
  const refreshShot = requested === 'release' && p.actionId === EWebAction.Jumper &&
    tick === m.tick && m.pose?.view === 'side' && m.pose.illustrated && m.pose.dir !== dir &&
    m.pose.action === 'release' && m.pose.serial === p.actionSerial && view === 'back' &&
    cameraMode === '2k' && s.phase === PlayPhase.Shot && s.owner === p.index &&
    p.actionAge >= .45 && !p.air && !p.z && !p.stun && !p.down &&
    !s.ultimate && !s.blocked && !s.oop && !s.paused && !s.freeze;
  if (!advancePose && !refreshShot && !landed && m.pose && tick === m.tick && gripFrame === m.pose.gripFrame && m.pose.clip === clip && m.pose.serial === p.actionSerial && (!isolated || m.pose.isolated) &&
      (m.pose.action === move || (isLocomotion(m.pose.action) && isLocomotion(move)))) {
    if (!m.pose.recovery && !holdStagger(m.pose,cam,p,s) && !holdResetFacing(m.pose) && !isDelivery(p.actionId) && !holdDefenseFacing(m.pose) && !m.pose.postDepth && !(s.owner === p.index && isHelix(s))) {
      // Keep the painted number and legging on their original sides until the next run drawing.
      const holdRun = p.id === 'dani_reyes' && m.pose.illustrated && m.pose.view === 'front' &&
        m.pose.action === 'run' && s.owner !== p.index && m.pose.ballX === undefined &&
        (cameraMode === 'sideline'
          ? p.actionId === EWebAction.Run || p.actionId === EWebAction.Sprint
          : cameraMode === '2k' && p.actionId === EWebAction.Run);
      if (!holdRun && !m.pose.passWalk && m.pose.dir !== dir) {
        if (m.pose.rearClip || hasPainting(m.pose)) m.pose.density = 0;
        m.pose.dir = dir;
      }
    }
    m.pose.x = pos.x;
    m.pose.y = pos.y;
    m.pose.scale = scale;
    return m;
  }
  // Profile projection is a drawing correction. Do not blend it into the next move.
  const previous = m.pose?.profileLegs ? { ...m.pose, ...m.pose.profileLegs } : m.pose;
  m.tick = tick;
  const kind = classifyBasketballMove(p, s);
  const locomotion = isLocomotion(move);
  const passiveDefense = p.team !== s.team && locomotion;
  const poseAction = locomotion
    ? kind === 'stumble' ? 'stun' : kind === 'poke' ? 'swipe' : move
    : move;
  const special = p.team ? getAwaySpecialPose(p, s, timeS) : getHomeSpecialPose(p, s, timeS);
  const pulse = Math.sin(t * poseHz * 0.32 + p.index * 1.7);
  const run = clamp((speed - 0.35) / 3), sprint = turboWeight > 0 && speed > 1;
  const cycle = poseAction === 'run' || poseAction === 'dribble' ||
    poseAction === 'catch' || defending ? m.runPhase : m.phase;
  const stride = Math.sin(cycle) * run, lift = Math.cos(cycle) * run;
  const age = t - m.began, impact = t - m.landed;
  const land = impact < 0.3 ? 0.12 * Math.cos(impact * 19) * Math.exp(-impact * 9) : 0;
  let hip = -48 + pulse * 0.65, lean = 0.045, twist = 1, tilt = -0.04 * pulse;
  let squish = land + pulse * 0.007;
  let mood: Mood = (tick + p.index * 17) % 64 === 12 ? 'blink' : 'focus';
  let rear: Arm = [18, hip - 10, 24, hip + 2, 'open', 2.55],
    front: Arm = [-18, hip - 10, -12, hip + 1, 'open', -2.9];
  let left: Leg = [-10, -25, -13, -5, 0],
    right: Leg = [12, -25, 14, -5, 0];

  const lateral = velocity.across * dir / Math.max(.35, speed);
  const travelDepth = Math.abs(velocity.depth) / Math.max(.35, speed);
  const impulse = Math.tanh(m.drive * .65);
  // Reach the drive posture in a few live samples. Releasing Turbo unwinds
  // more gradually, without borrowing time from the first acceleration step.
  const forward = (p.vx * p.faceX + p.vy * p.faceY) / Math.max(.35, speed);
  const goal = sprint && (poseAction === 'run' || poseAction === 'dribble')
    ? turboWeight * ease((speed - 1) / 2.5) * ease((forward - .1) / .6) : 0;
  const lastBurst = m.burst ?? goal;
  const burst = m.burst = goal + (lastBurst - goal) * Math.exp(-dt * (goal > lastBurst ? 24 : 14));
  // A cutter can keep watching the passer while driving across the court.
  // Wait through brief changes of facing, then ease out even if possession changes.
  let travel: [number, number] | undefined;
  const rearRun = view === 'back' && poseAction === 'run';
  const cutGoal = rearRun && p.team === s.team && s.owner !== p.index &&
    s.phase === PlayPhase.Carry && !special && !p.air && !p.z && !p.stun && !p.down &&
    !s.ultimate && !s.oop && !s.blocked
    ? turboWeight * ease((speed - 1.35) / 3.5) * ease((.35 - Math.abs(forward)) / .14) *
      ease((-depth - .26) / .24) : 0;
  const lastCut = m.lateralCut ?? 0;
  m.cutAge = cutGoal > .3 && goal < .1 ? (m.cutAge ?? 0) + dt : 0;
  const targetCut = m.cutAge > .16 || lastCut > 0 ? cutGoal : 0;
  const cut = m.lateralCut = rearRun ? lastCut + Math.min(5 * dt, Math.max(-5 * dt, targetCut - lastCut)) : 0;
  if (poseAction === 'run') {
    const drive = Math.max(burst, cut * .62);
    ({ hip, lean, twist, tilt, left, right, travel } = offBallRun(cycle, speed, lateral,
      travelDepth, turboWeight, impulse, playerSize, drive, stiff, cut,
      !special && !p.air && p.z <= .04 && !p.down && !p.stun && !s.ultimate ?
        { clock:stepClock, time:t, dir } : undefined));
    ({ front, rear } = offBallArms(cycle, speed, lateral, view, hip, lean, twist, drive, stiff, cut));
  }
  switch (poseAction) {
    case 'stun':
      hip = p.down ? -14 : -30;
      lean = -0.46 + 0.13 * pulse;
      tilt = 0.26 * pulse;
      mood = 'dizzy';
      left = [-18, -14, -32, -5, 0];
      right = [18, -18, 34, -5, 0];
      rear = [17, hip - 9, 31, hip - 14, 'open', 1.3];
      front = [-34, hip - 15, -44, hip - 27, 'open', -0.6];
      break;
    case 'dunk':
      hip = p.z < 0.08 ? -36 : -47;
      lean = p.z < 0.08 ? 0.26 : -0.16;
      mood = 'roar';
      tilt = -0.14;
      if (p.z > 0.06) {
        left = [-11, -25, -29, -18, -0.85];
        right = [23, -36, 16, -17, 0.48];
      } else {
        left = [-18, -21, -27, -5, 0];
        right = [20, -22, 16, -5, 0];
      }
      break;
    case 'catch': {
      const fold = clamp(age * 10);
      hip = -43 + 4 * fold + Math.abs(stride);
      lean = .19 - .09 * fold + .04 * run;
      tilt = -.12 + .08 * fold;
      twist = .86;
      left = [-14 + stride * 4, hip + 19, -23 + stride * 7, -5 - Math.max(0, lift) * 10, -.24 * run];
      right = [18 - stride * 3, hip + 16, 16 - stride * 4, -5 + Math.min(0, lift) * 10, .24 * run];
      break;
    }
    case 'rebound': {
      const tuck = clamp(age * 10);
      lean = -.04 + .12 * tuck;
      tilt = -.17 + .18 * tuck;
      left = [-15, -25 - 3 * tuck, -23, -11, -.52];
      right = [17, -27 - 5 * tuck, 24 - 5 * tuck, -12, -.3 + .48 * tuck];
      break;
    }
    case 'gather':
      hip = -38 - 10 * clamp(p.z * 3);
      lean = 0.18 - clamp(p.z) * 0.23;
      left = [-15, hip + 19, -19, -5, 0];
      right = [18, hip + 18, 13, -5, 0];
      break;
    case 'release':
      lean = -0.06;
      tilt = -0.13;
      if (p.z > 0.04) {
        left = [-9, -26, -15, -10, -0.48];
        right = [14, -29, 12, -8, 0.18];
      }
      rear = [18, -90, 25, -107, 'flick', age < 0.09 ? -0.96 : 0.27];
      front = [-15, -88, -5, -101, 'open', 0.37];
      break;
    case 'block':
    case 'contest':
      if (move === 'block' && p.actionId === EWebAction.Block && (!poster || p.z > 0)) {
        ({ hip, lean, tilt, twist, front, rear, left, right } = blockMotion(cam, p, s, dir, view, age));
        break;
      }
      lean = -0.06;
      tilt = -0.15;
      rear = [17, -89, 21, -104, 'open', 0.25];
      front = [-28, -64, -40, -56, 'open', -2];
      if (move === 'block') {
        front = [-22, -87, -27, -102, 'open', -0.4];
        left = [-15, -25, -23, -11, -0.52];
        right = [17, -27, 24, -12, -0.3];
      } else {
        left = [-14, -25, -21, -5, 0];
        right = [16, -25, 21, -5, 0];
      }
      break;
    case 'swipe': {
      // A stationary deflection comes from the planted stance. Keep the
      // trailing shoe under the hip instead of snapping into a full lunge.
      const lunge = ease(speed / 2.4);
      const reach = age < .05 ? .38 : 1;
      hip = -34;
      lean = (.28 + .15 * lunge) * reach;
      left = [-15 - lunge, -19, -18 - 14 * lunge, -5, 0];
      right = [17 + 6 * lunge, -20, 20 - 2 * lunge, -5, 0];
      rear = [19 + 12 * reach + 6 * lunge, -42 - 6 * reach,
        27 + (14 + 10 * lunge) * reach, -39 - 4 * reach, 'open', 1.95];
      front = [-15, -43, -30, -47, 'open', -1.5];
      break;
    }
    case 'guard': {
      if (p.team !== s.team) {
        ({ hip, lean, twist, tilt, left, right, front, rear, travel } =
          defensiveStance(cam, p, s, dir, stride, lift, pulse, cycle, travelDepth, impulse, playerSize, view, read));
        break;
      }
      // Lead with the chest and load the inside knee before the shuffle.
      const slide = 4 * stride, weight = clamp(velocity.across * dir * 0.22 + pulse * 0.28 + 0.35, -1, 1);
      hip = -34 + Math.abs(stride) * 2 + pulse * 0.65;
      lean = 0.22 * weight;
      twist = 0.96 - 0.1 * Math.abs(weight);
      tilt = -0.1 * weight;
      left = [-20 + slide + weight * 3, -20 + weight * 3, -30 + slide, -5 - Math.max(0, lift) * 5, 0];
      right = [20 + slide + weight * 3, -20 - weight * 3, 30 + slide, -5 + Math.min(0, lift) * 5, 0];
      rear = [27 + weight * 4, hip - 15 + weight * 3, 39 + weight * 4, hip - 9 + weight * 7, 'open', 2.19];
      front = [-27 + weight * 4, hip - 15 - weight * 3, -40 + weight * 4, hip - 9 - weight * 7, 'open', -2.04];
      break;
    }
    case 'pass':
      lean = 0.22;
      twist = 0.8;
      rear = [30, -69, 42, -64, 'open', 1.6];
      front = [7, -60, 21, -59, 'open', 1.5];
      break;
    case 'cross': {
      const turn = Math.cos(p.crossAge * 13);
      const push = Math.max(0, lift), drive = Math.max(0, -lift);
      hip = -35 + clamp((1 - s.ballZ) / .88) * 3.5 + 1.4 * Math.abs(stride);
      lean = turn * .39 + stride * .035;
      twist = .76 + Math.abs(turn) * .18;
      tilt = -.14 * turn;
      left = [-20 + 5 * turn, -20 + 4 * turn, -30 + stride * 6, -5 - push * 12, -push * .54];
      right = [20 + 5 * turn, -20 - 4 * turn, 30 - stride * 6, -5 - drive * 10, drive * .36];
      front = [-15 - 3 * stride, hip - 15, -18 + stride, hip - 4, 'open', 2.86];
      break;
    }
    case 'dribble':
      ({ hip, lean, twist, tilt, left, right, front, rear, travel } = onBallRun(cycle, speed,
        lateral, travelDepth, turboWeight, impulse, playerSize, s.ballZ, 0, burst, stiff,
        p.actionId === EWebAction.Dribble && p.index === s.owner && !special &&
          !p.crossAge && !p.hold && !p.air && !p.lay && !s.ultimate ? -forward * speed : undefined, dt));
      break;
  }

  // The move reader resolves simulation clips and inferred plays. Keep the
  // ball socket authoritative when a move also requests an arm override.
  // Ignore intent-only changes that would restart an in-flight blend.
  const modifier = move === 'catch' || move === 'rebound' || kind === 'handup' ||
    (kind === 'boxout' && move === 'guard') || (kind === 'screen' && speed >= 1) ? 'none' : kind;
  switch (modifier) {
    case 'stepback':
    case 'fadeaway':
      lean = kind === 'fadeaway' ? -0.24 : -0.18;
      left = [-14, -24, -23, -5, 0];
      right = [21, -27, 26, p.z > 0.04 ? -13 : -5, p.z > 0.04 ? 0.28 : 0];
      break;
    case 'eurostep':
    case 'layup':
    case 'alleyoop':
      if (p.z > 0.04 || p.lay) {
        lean = kind === 'eurostep' ? 0.22 * Math.sin(age * 13) : 0.15;
        right = [24, hip + 8, 14, hip + 26, 0.46];
        left = [-10, hip + 22, -23, p.z > 0.04 ? -11 : -5, p.z > 0.04 ? -0.5 : 0];
      }
      break;
    case 'postup':
      twist = 0.78;
      lean = -0.19;
      front = [-26, hip - 18, -34, hip - 30, 'open', -0.38];
      break;
    case 'screen':
      hip = -42;
      left = [-16, -23, -22, -5, 0];
      right = [16, -23, 22, -5, 0];
      front = [-16, -51, -3, -45, 'fist', 0.4];
      rear = [17, -52, 5, -45, 'fist', -0.4];
      break;
    case 'boxout':
      hip = -37;
      left = [-19, -20, -28, -5, 0];
      right = [19, -20, 28, -5, 0];
      rear = [25, -53, 38, -58, 'open', 1.32];
      front = [-25, -53, -38, -58, 'open', -1.32];
      break;
    case 'pumpfake':
      hip += 4 * Math.sin(age * 14);
      tilt = -0.2;
      break;
    case 'jumppass':
      left = [-16, -27, -25, -13, -0.5];
      right = [16, -28, 24, -14, 0.38];
      break;
  }
  if (special && special.label !== 'Orbital Three') {
    lean = clamp(lean + (special.leanAdd ?? 0) * 0.7 + (special.spinAngle ?? 0), -0.5, 0.55);
    twist *= 1 + ((special.stretchX ?? 1) - 1) * 0.65;
    squish += (1 - (special.stretchY ?? 1)) * 0.55;
    const raise = special.armRaise ?? 0;
    if (raise && move !== 'release' && !passiveDefense) {
      rear = [18, hip - 13 - raise * 28, 22, hip - 4 - raise * 52, 'open', 2.24 - raise * 2];
      front = [-19, hip - 13 - raise * 26, -23, hip - 3 - raise * 49, 'open', -2.24 + raise * 2];
    }
  }
  const val = p.id === 'val_kovacs';
  const illustrated = hasMotionRig(p.id) ? p.id : undefined;
  const camille = illustrated === 'camille_laurent';
  const newStarter = illustrated && !camille && !val;
  const profile = (driving || clip === 'HookShot' || val || !!illustrated) && view === 'side';
  const square = view === 'front' && (!(val || camille) || Math.abs(across) < (previous?.square ? 0.42 : 0.31));
  if (newStarter && poseAction === 'idle' && kind !== 'screen' && kind !== 'boxout' && !special) {
    const center = p.id === 'amara_okafor', wing = p.id === 'soraia_vance';
    const relaxed = p.id === 'dani_reyes' || wing;
    hip -= center ? 3 : 2;
    twist = profile ? .68 : relaxed ? .9 : .95;
    lean = center ? .035 : wing ? -.06 : relaxed ? -.09 : .085;
    tilt = center ? -.06 : relaxed ? .105 : -.08;
    const spread = profile ? 9 : center ? 14 : relaxed ? 9 : 12;
    left = [-spread * .54, -26, -spread, -5, 0];
    right = [spread * .69, -25, spread, -5, 0];
    // The hand continues past its painted wrist socket. In profile the
    // shoulder moves inward, so let the near hand fall over the shorts.
    front = profile ? [-8.5, hip - 8, -2.5, hip + 4, 'open', 2.8]
      : [-12, hip - 8, -13, hip + 5, 'open', 2.96];
    rear = profile ? [8, hip - 8, 10, hip + 5, 'open', 2.7]
      : relaxed ? [21, hip - 9, 10, hip - 2, 'open', -2.4]
      : [13, hip - 8, 14, hip + 5, 'open', 2.95];
  }
  if (camille) {
    if (poseAction === 'idle' && kind !== 'screen' && kind !== 'boxout') {
      lean = profile ? .025 : square ? -.025 : .09;
      twist = profile ? .7 : square ? 1 : .83;
      tilt = -.075;
      left = [square ? -6 : -4, -25, square ? -10 : -13, -5, 0];
      right = [square ? 8 : 9, -25, square ? 9 : 13, -5, 0];
      front = [profile ? -8.5 : -13, hip - 8, profile ? -2.5 : -14, hip + 4, 'open', 2.96];
      rear = [profile ? 8 : 12, hip - 8, profile ? 10 : 13, hip + 5, 'open', 2.8];
    } else if (poseAction === 'cross' && kind !== 'stepback') {
      const cut = Math.cos(p.crossAge * 13);
      hip = -34 + Math.abs(stride);
      left = [-20 + 3 * cut, -19 + cut, -28, -5, 0];
      right = [20 + 3 * cut, -19 - cut, 27, -5, 0];
    } else if (poseAction === 'guard' && p.team === s.team) {
      left[2] += 5;
      right[2] -= 5;
      front[2] += 3;
      rear[2] -= 3;
    } else if (poseAction === 'release' && !p.lay) {
      // High left-handed follow-through, guide hand peeling off to the side.
      lean = -.085;
      tilt = -.1;
      twist = .84;
      front = [-9, hip - 38, -6, hip - 54, 'flick', 1.05];
      rear = [20, hip - 31, 16, hip - 45, 'open', .68];
      left = [-7, hip + 21, -14, hip + 41, .4];
      right = [12, hip + 19, 8, hip + 41, .32];
    } else if (profile) twist = Math.min(twist, .76);
  }
  // C has a higher waist. Keep the shoe contacts and ball sockets fixed.
  // Moving poses already solve hip height against the planted ankle.
  if (camille && !special && (poseAction === 'idle' || poseAction === 'cross' || (poseAction === 'guard' && p.team === s.team))) {
    const rise = poseAction === 'idle' ? 3.5 : 2;
    hip -= rise;
    for (const leg of [left,right]) leg[1] -= rise * .5;
    for (const arm of [front,rear]) { arm[1] -= rise; arm[3] -= rise; }
  }
  if (p.index === s.owner && (orbitalGrip(s) || (move === 'release' && orbitalShot(s)))) {
    // Keep the shoulder sockets level as the left wrist rolls into the shot.
    lean = -.055;
    twist = .87;
    squish = 0;
    if (move === 'release') {
      const snap = clamp(((s.playElapsed ?? 0) - (s.playApex ?? 0)) / .15);
      front = [-12, -84, -7 + snap, -98 - 4 * snap, 'flick', .2 + snap];
      rear = [9 + 9 * snap, -85 + 6 * snap, 3 + 15 * snap, -102 + 13 * snap, 'open', .4 + .4 * snap];
    }
  }
  if (val) {
    // Turn the rib cage with the head. Keep the hips and planted foot independent.
    if (poseAction === 'idle' && kind !== 'screen' && kind !== 'boxout') {
      lean = profile ? 0.12 : square ? -0.045 : 0.095;
      tilt -= 0.045;
      twist = profile ? 0.66 : square ? 1 : 0.86;
      if (mood === 'focus') mood = 'grin';
      left = [profile ? -1 : -7, -25, profile ? -10 : -8, -5, 0];
      right = [profile ? 11 : 14, -24, profile ? 9 : 17, -5, 0];
      front = profile ? [-10, hip - 11, -8, hip + 4, 'open', 2.92]
        : [-20, hip - 11, -12, hip - 3, 'fist', 2.13];
      rear = profile ? [12, hip - 11, 18, hip, 'open', 2.58]
        : [16, hip - 10, 19, hip + 4, 'open', 2.94];
      if (!profile && !square) {
        left = [-10, -24, -18, -5, 0];
        right = [10, -25, 8, -5, 0];
        front = [-16, hip - 11, -19, hip + 3, 'open', -2.81];
        rear = [20, hip - 13, 12, hip - 3, 'fist', -2.49];
      }
    } else if (poseAction === 'cross' && kind !== 'stepback') {
      const cut = Math.cos(p.crossAge * 13);
      hip = -32 + 1.2 * Math.abs(stride);
      lean = .51 * cut;
      tilt = -.26 * cut;
      left = [-19 + 8 * cut, -18 + 4 * cut, -31 - 3 * cut, -5, 0];
      right = [19 + 8 * cut, -18 - 4 * cut, 31 - 3 * cut, -5, 0];
    } else if (poseAction === 'dunk' && p.z > 0.08 && s.sky) {
      // Opposing diagonals expose the face between the ball and the raised knee.
      lean = 0.19 * clamp(p.z / 0.81) - 0.08;
      twist = 0.84;
      tilt = -0.25;
      left = [-13, hip + 22, -32, hip + 20, 1.13];
      right = [24, hip - 5, 18, hip + 15, 0.68];
    } else if (poseAction === 'release' && p.z > 0.04 && kind !== 'layup') {
      twist = 0.79;
      tilt = -0.21;
      rear = [16, -89, 22, -105, 'flick', age < 0.09 ? 0.39 : 1.1];
      front = [-20, -86, -15, -101, 'open', 0.68];
      left = [-8, -25, -17, -9, 0.47];
      right = [18, -33, 12, -14, 0.4];
    } else if (profile) twist = Math.min(twist, 0.72);
  }
  // Sample only on a new drawing. A change of take (e.g. hold to jab)
  // starts a blend even when both actions use the same ball solver.
  const windup = p.index === s.owner && driveTell(s);
  const driveFinish = p.index === s.owner && (s.dunkClip === 'ShootingStar' || s.dunkClip === 'Tornado' || s.dunkClip === 'PartnerMonsterDunk');
  if (windup) {
    const { lift, drive } = gatherBeats(s);
    hip = -39 - 6 * lift + 3 * drive;
    lean = .12 - .18 * lift + .32 * drive;
    tilt = -.16 * lift;
    twist = .88 - .24 * drive;
    squish = 0;
    left = [-13 + 5 * lift, hip + 19, -17, -5, 0];
    right = [17 - 6 * lift + 6 * drive, hip + 19, 13, -5, 0];
  }
  // The travelling cut keeps the ordinary run, including the live Turbo
  // lean and the arm swing. Layer the plant over it as speed falls.
  const runningCut = !flat && illustrated && poseAction === 'run' && cutRoute(p, s);
  const extra = windup || driveFinish || runningCut ? undefined : deliveryPose(p, s, view, across * dir, dir, depth) ?? footworkPose(p, s, view, { cam, previous, dir }) ?? handlePose(p, s, view);
  const layup = finishing ?
    layupPose({ actionId: finish.actionId, phase: finishPhase(p,s), side: finish.side,
      view, airborne: p.z > .04, z: p.z }, finish.style, rimOffset(cam,p,s), dir, cameraMode === 'sideline') : undefined;
  const jumper = ordinaryJumper(p,s,view,previous,dir,cameraMode === 'sideline',lastSpeed,across,cam);
  const authored = jumper ?? layup ?? extra ?? (!windup && !driveFinish && clip && actionPose({
    actionId: clip, phase, side: flat ? 1 : p.actionSide, view, z: p.z,
    actorHeight: look(p.id, p.team).height,
    ballZ: s.ballZ,
    jumpTime: p.air, secured: p.index === s.owner && s.phase === PlayPhase.Carry,
    airborne: !!(p.actionFlags & WebActionFlags.Airborne) || p.z > .04,
  }));
  if (t < m.shocked) mood = 'shock';
  const basis = cam.lens.matrixWorld.elements;
  const allowQuarter = illustrated && !flat && (!poster || move === 'block');
  // Rotate only the painted layers during the layup approach. The shot
  // socket and planted feet already use the authored rim-facing basis.
  let paintDepth = depth, paintAcross = across;
  if (finishing && move === 'gather' && p.lay > 0 && p.lay < .022 &&
      (p.actionId === EWebAction.Layup_L || p.actionId === EWebAction.Layup_R)) {
    const forward = p.team ? -1 : 1;
    const yaw = Math.atan2(p.faceY * forward, p.faceX * forward);
    if (Math.abs(yaw) < Math.PI / 2) {
      const angle = yaw * (1 - ease(p.lay / .022));
      const paint = viewMotion(cam, forward * Math.cos(angle), forward * Math.sin(angle));
      paintDepth = paint.depth;
      paintAcross = paint.across;
    }
  }
  const shotStyle = jumper ? skillForm(p).shot : 0;
  const faceQuarter = allowQuarter && (view !== 'side' || paintDepth !== depth) ? quarterView(paintDepth, paintAcross, previous?.faceQuarter, true) : undefined;
  // When turning from a diagonal to profile the body can keep the same
  // view down to .25 depth. Don't flash the square chest in that interval.
  const chestTurn = quarterView(paintDepth, paintAcross, previous?.quarter) ??
    (view !== 'side' && Math.abs(paintDepth) < .41 ? faceQuarter : undefined);
  m.pose = {
    gaze: read && read.relaxed > .48 && !special && !authored && !p.air && speed < 5.5
      ? defensiveLook(cam,p,s.live,read,dir) : undefined,
    armStride: Math.cos(cycle-.12)*run,
    armRate: -Math.sin(cycle-.12)*run,
    runPitch: move === 'run' && poseAction === 'run' && !special && !authored && !isolated &&
      !p.air && !p.stun && !p.down && p.index !== s.owner
      ? ease((speed - .2) / 2.55) * ease(((p.vx*p.faceX + p.vy*p.faceY) / Math.max(.1,speed) - .3) / .55)
      : undefined,
    guardRoll: defending && !special && !authored && !isolated && !p.reach && !p.palm &&
      s.phase === PlayPhase.Carry ? .22 * stride - .11 * lift + .06 * pulse * (1 - run) : undefined,
    spine: illustrated && !authored && !special && !isolated && p.z <= .04 &&
      (move === 'run' || move === 'guard' || (move === 'dribble' && p.actionId === EWebAction.Dribble))
      ? articulate(lean, view !== 'side', stride, lift, run, m.drive * .5) : undefined,
    keySide: featured ? dir * (10*basis[2]-13*basis[0])/16.4 : undefined,
    keyColor: featured ? cam.playerLight : undefined,
    // Share the same pose dimensions from the first tick.
    illustrated,
    faceQuarter,
    // The deep three-quarter head sees the same lens as the jersey, even
    // while the dribble changes hands. Keep a dead band at the angle change.
    deepTurn: illustrated === 'dani_reyes' && Math.abs(paintDepth) < (previous?.deepTurn ? .62 : .53),
    quarter: allowQuarter ? torsoQuarter(illustrated, chestTurn) : undefined,
    frontalJumper: !!jumper && view === 'front' && p.actionId !== EWebAction.Fadeaway && shotStyle !== 0,
    wristTurn: p.index === s.owner && orbitalShot(s) && !orbitalGrip(s)
      ? ease(((s.playElapsed ?? 0) - (s.playApex ?? 0)) / .085) : jumper && p.actionId === EWebAction.Jumper && move === 'release' && (shotStyle === 2 || (view !== 'side' && shotStyle === 1))
      ? ease(p.actionAge / .075) * (1 - ease((p.actionAge - .43) / .22)) * (view === 'side' ? 1 : shotStyle === 2 ? 4 : 3.65) : 0,
    sprite: previous?.sprite, density: 0, dir, view, scale, x: pos.x, y: pos.y,
    lean, squish, hip, twist, tilt, mood, square, profile, action: move, tick,
    curls: movingHair.has(p.id) ? rubyHair(previous?.curls, tick, cameraMode, velocity.across, p.z,
      m.runPhase, !p.air && !p.down && !p.stun && (move === 'run' || move === 'dribble' || move === 'catch' || defending) ? speed : 0) : undefined,
    whip: m.drag * dir + 0.08 * pulse + stride * 0.1 +
      (val ? move === 'dunk' ? 0.76 : move === 'cross' ? 0.53 : move === 'release' ? 0.34 : 0 : 0),
    rear, front, left, right, poseAction, modifier, clip, isolated, serial: p.actionSerial, gripFrame,
    special: extra ? key : clip ?? special?.label,
    ...authored,
  };
  followThrough(m.pose, cam, p, s, velocity.across);
  spinPose(m.pose, cam, p, s);
  courtGaze(m.pose, cam, p, s);
  // A forward lean seen end-on shortens the apparent shoulder-to-hip
  // distance. Project the shirt and its neck and arm sockets together.
  if (m.pose.spine && burst > .001 && (move === 'run' || move === 'dribble')) {
    const depthDrive = burst * travelDepth * travelDepth;
    m.pose.spine.height = 1 - depthDrive * (.22 + .06 * Math.max(0, impulse));
    m.pose.spine.chest += depthDrive * 1.45 * lift;
    m.pose.spine.ribs -= depthDrive * .75 * lift;
    if (move === 'run') {
      // Drop the advancing shoulder. Carry both bent arms with the
      // projected sockets as the runner tips away from the camera.
      m.pose.spine.slope = .14 * depthDrive * lift;
      for (const side of [-1, 1] as const) {
        const arm = side === -1 ? m.pose.front : m.pose.rear;
        const offset = 22 * (1 - m.pose.spine.height) + side * 8.6 * m.pose.spine.slope;
        arm[1] += offset;
        arm[3] += offset;
      }
    }
  }
  // A running receiver can take two steps during the pass animation.
  // Leave the chest and palms on their contact keys, but keep the stride
  // moving underneath. A planted catch or a step-back retains its own base.
  const movingPass = p.actionId === EWebAction.CatchBall || move === 'catch' || move === 'pass';
  const runningCatch = move === 'catch' && p.actionId === EWebAction.CatchBall;
  const movingCatch = runningCatch && cameraMode === '2k';
  if (movingPass && speed > (movingCatch ? .25 : 1.35) && !p.air && p.z <= .04 && !layup && !windup) {
    const gait = offBallRun(m.runPhase, speed, lateral, travelDepth, sprint, impulse, playerSize);
    const weight = movingCatch ? ease((speed - .25) / 2.45) : ease((speed - 1.35) / 1.8);
    travel = [weight * gait.travel[0], weight * gait.travel[1]];
    for (const side of ['left', 'right'] as const) {
      const limb = m.pose[side], step = gait[side];
      for (let i = 0; i < 5; i++) limb[i] += weight * (step[i] - limb[i]);
    }
  }
  // Only blend held drawings. prepare() solves the live wrists afterwards.
  // Generic action IDs can describe multiple finishes. Keep the selected
  // body track in sync with the arms and ball through the plant and turn.
  const selected = move === 'dunk' && p.index === s.owner ? dunkFrame(s) : undefined;
  const take = !authored || (!s.ultimate && !s.oop && !s.dunkCatch &&
    (!s.dunkPoster || selected?.name.startsWith('Reverse_'))) ? selected : undefined;
  const blockPlant = landed && previous?.action === 'block' && previous.view === 'back' &&
    previous.dir !== dir && view === 'back' && (move === 'idle' || move === 'guard') &&
    cameraMode === '2k' && !poster && !s.blocked && !s.ultimate;
  if (take) {
    applyDunk(m.pose, take, view === 'back');
    if (take.name === 'Reverse_Two' && !s.ultimate) {
      for (const sign of [-1, 1]) {
        const leg = sign < 0 ? m.pose.left : m.pose.right;
        balanceJoint(leg, sign * 5.4 * m.pose.twist, m.pose.hip + 1, leg[2], leg[3], 22);
      }
    }
    // A straight lift keeps its approach angle. Only rotating takes change facing.
    if (s.dunkClip === 'PartnerMonsterDunk' ||
        (!s.ultimate && !take.name.startsWith('Reverse_') && take.name !== 'Power_Drop_Step' && take.name !== 'Spin_360'))
      m.pose.view = view;
    m.pose.profile = m.pose.view === 'side';
    m.pose.squish = 0;
    m.pose.whip += .65 * Math.sin(take.t * Math.PI);
    m.blend = undefined;
  } else if (jumper || layup || (previous?.action === 'gather' && move === 'pass' && isDelivery(p.actionId)) ||
      // The authored takes share a base pose. Preserve the catch blend across
      // successive samples of the same take instead of snapping on frame two.
      (clip?.startsWith('TT_') && previous?.clip?.startsWith('TT_') && previous.clip !== clip)) {
    m.blend = undefined;
  } else {
    let from = move === 'dribble' && previous?.gaitLegs && previous.action !== move
      ? { ...previous, ...previous.gaitLegs } : previous;
    // A pump fake is a separate painted layer. The ordinary dribble under
    // it has a free wrist and a different knee load. Carry the last visible
    // contact across the switch to a stationary two-handed read.
    if (clip === 'TT_Hold' && previous && dt >= 0 && dt <= .085 &&
        previous.view === view && previous.dir === dir && speed < .12 &&
        p.index === s.owner && s.phase === PlayPhase.Carry && !s.ultimate &&
        !s.oop && !s.blocked && !s.stop && !p.air && !p.z && !p.stun && !p.down &&
        (p.actionFlags & WebActionFlags.TwoHanded) && (p.actionFlags & WebActionFlags.ContactActive)) {
      const prior = m.finishLayer?.pose;
      if (previous.modifier === 'pumpfake' && prior?.shotPocket && prior.serial === previous.serial &&
          prior.illustrated && prior.dir === dir && prior.view === view && p.actionAge < .085) {
        from = pumpStance(cam, p, s, prior);
        m.pose.heldPump = true;
      } else if (previous.heldPump && previous.serial === p.actionSerial) m.pose.heldPump = true;
      if (m.pose.heldPump) {
        // Let the hips settle over these shoes, without opening a second
        // stance underneath the already planted ankles.
        for (const key of ['left','right'] as const) {
          const leg = m.pose[key], anchor = previous[key];
          leg[0] += .62 * (anchor[2] - leg[2]);
          leg[2] = anchor[2];
        }
      }
    }
    const turnFromPass = walkOut && previous?.action === 'pass' && previous.dir !== dir;
    if (walkOut) m.pose.passWalk = true;
    // The hook is keyed through release. Mixing a projected wrist back
    // into the authored pose would apply the shoulder turn twice.
    m.blend = clip === 'HookShot' && previous?.hookDepth != null ? undefined :
      blendPose((blockPlant || recoverDeny || turnFromPass) && previous ? rebaseBlock(previous) : from, m.pose, m.blend, t, passiveDefense);
  }
  if (illustrated && selected && !take) carryPosterStride(m.pose, selected);
  // A hard pass can switch the mark or turn a runner through the camera.
  // Preserve screen-side arms through the turn without delaying the feet.
  const turning = previous && (previous.view !== view || previous.dir !== dir);
  const runningTurn = move === 'run' && previous?.action === 'run' && turning;
  const marking = previous?.action === 'guard' && move === 'guard' && passiveDefense;
  // Let both joints finish the turn into profile over the next few drawings.
  const leavingCut = previous?.action === 'run' && move === 'run' && previous.dir === dir &&
    view === 'side' && dt > 0 && dt < .05 && p.team === s.team && s.owner !== p.index &&
    s.phase === PlayPhase.Carry && !authored && !special && !m.blend && !p.air && !p.z &&
    !p.stun && !p.down && !s.ultimate && !s.oop && !s.blocked && Math.abs(forward) < .4 &&
    turboWeight > .3 && lateral < 0 && speed > 2.2;
  if (!leavingCut) m.cutExit = undefined;
  else if (previous.view === 'back') m.cutExit = t;
  const exitTurn = m.cutExit !== undefined && t - m.cutExit < .085;
  if (previous && ((marking && !post) || runningTurn || exitTurn) && !authored && !special && !m.blend) {
    for (const side of ['rear', 'front'] as const) {
      const flip = previous.dir !== dir;
      const old = flip ? previous[side === 'rear' ? 'front' : 'rear'] : previous[side];
      const from: Arm = flip ? [-old[0], old[1], -old[2], old[3], old[4], -old[5]] : old;
      const to = m.pose[side];
      const delta = Math.hypot(from[2] - to[2], from[3] - to[3]);
      const limit = exitTurn ? Math.min(12, Math.max(1, dt * 60) * 5.25) : runningTurn ? 12 : 10;
      const travel = exitTurn ? Math.max(delta, Math.hypot(from[0] - to[0], from[1] - to[1])) : delta;
      if (travel > limit) blendArm(from, to, limit / travel);
    }
  }
  // Clear any residual reach on the first isolated drawing, including
  // interrupted bites and screen reactions that supply their own arms.
  if (isolated) {
    for (const arm of [m.pose.rear, m.pose.front]) {
      const drop = Math.max(0, m.pose.hip - 33 - arm[3]);
      arm[1] += drop * .5;
      arm[3] += drop;
    }
  }
  if (m.blockLanded !== undefined && p.z <= .04 && isLocomotion(poseAction) && !authored && !special)
    absorbSwat(cam, p, s, m.pose, t - m.blockLanded, speed);
  // Let the arms trail the body compression as the missed reach settles into guard.
  if (previous && landed && previous.action === 'block' && move === 'guard' && !turning &&
      !authored && !special && !poster && !s.blocked && !s.ultimate && !s.oop && dt > 0 && dt < .025 &&
      s.phase === PlayPhase.Carry && p.team !== s.team && p.actionId === 0) {
    for (const sign of [-1, 1]) {
      const old = sign < 0 ? previous.front : previous.rear;
      const arm = sign < 0 ? m.pose.front : m.pose.rear;
      if (arm[3] > old[3]) blendArm(old, arm, .62);
    }
  }
  if (isDelivery(p.actionId)) settleDelivery(m.pose, previous, p, cam, s);
  if (animePass && featured && p.id === 'freya_lindqvist' && clip === 'InboundPass' &&
      m.pose.view === 'side' && !m.pose.ballHand) {
    // Peel the guide arm below the throwing wrist once the pass is away.
    const guide = m.pose.front[2] < m.pose.rear[2] ? m.pose.front : m.pose.rear;
    const side = guide === m.pose.front ? -1 : 1;
    const root = joint(m.pose,side*8.6,-22);
    const peel = ease((p.actionPhase-.52)/.24);
    const [ex,ey,wx,wy] = elbow(root,guide[2]-7*peel,guide[3]+10*peel,side,2.12);
    guide[0]=ex; guide[1]=ey; guide[2]=wx; guide[3]=wy;
    guide[5]+=peel*.36;
  }
  if (previous && move === 'rebound' && s.phase === PlayPhase.Loose) {
    // Open the hands toward an incoming board before possession changes.
    const b = ballPoint(cam, s);
    const x = (b.x - pos.x) * dir / scale, y = (b.y - pos.y) / scale;
    // The normal reach caps the outside wrist at x=27. Move it to the rim of the ball when they coincide.
    // A sparse sideline drawing already reaches the loose ball in one step.
    const high = (dt < .04 || cameraMode === '2k') && p.index === s.owner && s.rimHit && view === 'back' && p.z > .9 &&
      Math.abs(x-27) < 3 && y < -68 && y > -84 && !s.ultimate && !s.oop;
    // Centered rear reaches already have open hands. Keep only the loose ball position for the putback.
    const centered = cameraMode === '2k' && view === 'back' && p.index === s.owner && s.rimHit &&
      p.z > .9 && Math.abs(x) < 8 && y < -68 && y > -90 && !s.ultimate && !s.oop;
    if (high || centered) highBoard.set(cam, {id:p.id,index:p.index,serial:p.actionSerial,live:s.live,
      dir,mode:cameraMode,x,y});
    // Let raised hands open gradually on a high rim carom, before anyone secures it.
    // An airborne rebounder can meet a falling miss below the usual overhead reach.
    const rising = p.index !== s.owner && s.rimHit && !s.blocked && !s.ultimate && !s.oop &&
      ascending && p.z > .45 && p.z < 1.1 && p.air && x > 0 && x < 23 && y > -82 && y < -60;
    m.risingBoard = rising ? {cam,mode:cameraMode,serial:p.actionSerial,dir,view,time:s.live,x,y,z:p.z,front:m.pose.front,rear:m.pose.rear} : undefined;
    const carom = !high && s.rimHit && p.index === s.owner && p.z > 1.1 && !s.ultimate && !s.oop &&
      (previous.action === 'release' || previous.action === 'rebound');
    // Let a rising miss clear the outside wrist. Draw the other hand in too so the fingers stay apart.
    const inside = !high && s.rimHit && p.index === s.owner && !s.ultimate && !s.oop &&
      view === 'back' && cameraMode === '2k' && p.z > .8
      ? ease((x-21)/5) * ease((35-x)/5) * ease((-y-84)/3) * ease((103+y)/11) : 0;
    const reach = ease((66 - Math.abs(x)) / 26) * ease((-y - 45) / 24) * ease((120 + y) / 30);
    for (const sign of [-1, 1]) {
      const arm = sign < 0 ? m.pose.front : m.pose.rear;
      const from = sign * previous.dir * dir < 0 ? previous.front : previous.rear;
      const ox = from[2] * previous.dir * dir, oy = from[3];
      const tx = arm[2] + reach * ((high ? x + (sign > 0 ? 8 : -10) : clamp(x,-19,19) + sign * 8 - (sign > 0 ? 11 : 5) * inside) - arm[2]);
      const ty = arm[3] + reach * ((high ? y + (sign > 0 ? 1 : 0) : rising ? y : clamp(y,-87,-76)) - arm[3]);
      const k = Math.min(1, (high ? 14 : rising && dt > .025 ? 205 * dt : carom ? Math.min(18, 360 * dt) : 18) / Math.max(1, Math.hypot(tx-ox,ty-oy)));
      const socket = joint(m.pose, sign*8.6, -22);
      // Keep each elbow outside the chest as the hand passes shoulder height.
      const [ex,ey,wx,wy] = elbow(socket,ox+k*(tx-ox),oy+k*(ty-oy),sign,Math.atan2(.8,sign));
      arm[0]=ex; arm[1]=ey; arm[2]=wx; arm[3]=wy;
    }
  }
  // On a front-facing stop, unfold the crossing stride into the planted base
  // over multiple drawings instead of throwing the knee across the body.
  if (previous && move === 'dribble' && previous.action === move && view === 'front' &&
      previous.view === view && previous.dir === dir && !authored && !special && p.z <= .04) {
    for (const side of ['left','right'] as const) {
      const leg = m.pose[side], old = (previous.gaitLegs ?? previous)[side];
      const step = Math.max(Math.abs(leg[0]-old[0]),Math.abs(leg[2]-old[2]));
      if (step > 12) for (let i=0;i<5;i++) leg[i] = old[i]+(leg[i]-old[i])*12/step;
    }
  }
  // Seen head-on, most of a planted ball handler's knee flexion points toward
  // the lens. Foreshorten the thigh instead of bowing the shin past the shoe.
  const threatFake = clip === 'TT_Pump' || clip === 'TT_Jab_L' || clip === 'TT_Jab_R';
  const plantedCarry = threatFake || clip === 'TT_Hold' ||
    (move === 'dribble' && !authored && modifier === 'none');
  if (plantedCarry && m.pose.view === 'front' && speed < 1.8 && p.z <= .04 &&
      p.index === s.owner && !special && !s.ultimate &&
      cameraMode === 'sideline') {
    const settled = 1 - ease((speed - .35) / 1.45);
    m.pose.gaitLegs = { left: [...m.pose.left], right: [...m.pose.right] };
    for (const side of [-1, 1]) {
      const leg = side < 0 ? m.pose.left : m.pose.right;
      const root = side * 5.4 * m.pose.twist;
      const spread = (leg[2] - root) * side;
      // A jab lifts the shoe while the hips stay over the pivot. Follow half
      // the shoe's travel from the 17-unit stance, even while it is airborne.
      const weight = settled * ease(spread / 7) * (threatFake ? 1 : ease((leg[3] + 8) / 3));
      const reach = threatFake ? (spread + 17 - 5.4 * m.pose.twist) / 2 : spread;
      const excess = Math.max(0, (leg[0] - root) * side - .78 * reach);
      leg[0] -= side * excess * weight;
      leg[1] += Math.min(1.8, excess * .32) * weight;
    }
  }
  if (move === 'dribble' && !special && !authored && !s.ultimate)
    dribbleStop(m,cam,p,m.pose,previous,lastSpeed,dt);
  if (!poster && !authored && !special && !isolated && p.team !== s.team)
    refineDefense(m.pose, previous, p, s, cam, age, m.blend, dt);
  const relay = p.index === s.owner && relayLoad(s);
  if (relay) plantRelay(m.pose,relay);
  if (p.index === s.owner && ultimateHandle(s,9)) {
    ultimateSteps(m.pose,s,view,cam);
    m.pose.profile = m.pose.view === 'side';
    m.pose.squish = 0;
  }
  if (p.index === s.owner && helixPose(m.pose,s,view)) {
    brakeSprint(cam,s,m.pose);
    m.pose.profile=m.pose.view==='side';
    m.pose.squish=0;
    m.blend=undefined;
  }
  // Let the shoulders pass through profile when a cut reverses the viewing
  // direction between drawings. Special moves own their rotation keys.
  if (animePass && featured && previous && !flat && !s.ultimate && !p.air &&
      (isLocomotion(move) || move === 'catch') &&
      ((previous.view === 'front' && m.pose.view === 'back') ||
       (previous.view === 'back' && m.pose.view === 'front'))) {
    m.pose.view = 'side';
    m.pose.profile = true;
    m.pose.square = false;
    m.pose.twist = Math.min(m.pose.twist,.77);
  }
  if (layup && finish && previous && s.phase === PlayPhase.Carry)
    beginPickup(m.pose, previous, finish, t, dt, p.z === 0, balanceJoint);
  if (previous && p.index === s.owner && (finish || s.phase === PlayPhase.Loose))
    finishRecovery(m.pose, previous, finish, p, s, m.blend, speed, joint, balanceJoint, cam);
  postPlay(m.pose, previous, p, s, cam, playerSize, m.runPhase, impulse, joint, sole, balanceJoint);
  if (p.id === 'camille_laurent') postBend(cam, p, s, m.pose, joint);
  screenFootwork(m.pose, previous, p, s, cam, cycle, impulse, playerSize);
  firstStep(m.pose, previous, p, balanceJoint);
  overrun(m.pose, previous, p, s, cam);
  if (move === 'block' && !poster && illustrated) blockTurn(m.pose, previous, p, s, joint, balanceJoint);
  if (illustrated && !poster && !flat && (p.actionId === EWebAction.AnkleBroken || previous?.recovery))
    guardRecovery(m.pose, previous, p, s, t, basis, playerSize, balanceJoint);
  if (illustrated && !poster && !flat && previous?.recovery)
    passTurn(m.pose, previous, p, s, t, joint);
  looseBallRecovery(cam, s).body(m.pose, p);
  if (!flat) resetAndCut(m.pose, previous, cam, p, s, m.runPhase, lateral, travelDepth, sprint, impulse, joint, sole);
  minaGuardPivot(m.pose, previous, p, s, cam, balanceJoint);
  if (blockPlant && m.blend) plantBlockTurn(m.pose, m.blend.from);
  if (move === 'run' && previous?.action === 'idle' && m.blockLanded !== undefined &&
      t > m.blockLanded && t - m.blockLanded < .1 && p.z <= .04 && !authored && !special &&
      !s.ultimate && !s.blocked && cameraMode === '2k') blockFirstStride(m.pose, previous, joint);
  if (launched && m.pose.clip === 'Posterized') posterFall(m.pose, phase, joint);
  if (illustrated && !authored && !special && !flat && !poster)
    strideFlow(m.pose, p, s, cam, sole);
  // Moving catches and elbow seals borrow running legs under an authored torso.
  // Keep projecting their steps until the player slows into the stance.
  const runningSeal = p.actionId === EWebAction.ElbowSeal && move === 'run' && speed > 1.9;
  if (illustrated && !special && !flat && !poster && (!authored || approach || runningSeal || runningCatch)) {
    if (approach && speed > 1.35) {
      const gait = offBallRun(m.approachPhase!, speed, lateral, travelDepth, sprint, impulse, playerSize);
      const weight = ease((speed - 1.35) / 1.8) * (1 - ease((p.lay - .05) / .13));
      travel = [weight * gait.travel[0], weight * gait.travel[1]];
      for (const side of ['left', 'right'] as const) {
        const leg = m.pose[side];
        for (let k = 0; k < 5; k++) leg[k] += weight * (gait[side][k] - leg[k]);
      }
    }
    // Broadcast runners also need to counter the court's projected motion.
    // Leave some give at toe-off and ease out of the correction on a shuffle.
    // Chase the ball in court depth while leaving lateral shuffles on their own tracks.
    const guardStride = cameraMode === 'sideline' && defending && speed > 4.35 &&
      (p.actionId === EWebAction.Run || p.actionId === EWebAction.Sprint || p.actionId === EWebAction.Closeout);
    const broadcastStride = cameraMode === 'sideline' && !approach &&
      (guardStride || runningCatch || move === 'run' || (move === 'dribble' && forward > .35));
    if (travel && (approach || cameraMode === '2k' || broadcastStride) && speed > 1.9 && !p.air && p.z <= .04 &&
        !p.hold && !p.crossAge && !p.down && !p.stun && !s.ultimate &&
        (move === 'run' || defending || movingPass || approach || (move === 'dribble' && s.owner === p.index))) {
      // Project the sagittal stride into court depth as well as screen x.
      // The support shoe must move against the root even straight down the lane.
      const root = cam.project(p.x,p.y);
      const toward = cam.project(p.x+p.vx/speed,p.y+p.vy/speed);
      // Side-on passes already have a planted step in the authored pose.
      const depthWeight = guardStride ? .84 * ease((speed - 4.35) / 1.15)
        : broadcastStride && runningCatch ? .84 * ease(p.actionAge / .06)
        : broadcastStride ? .84 * (move === 'run' ? 1 : ease((forward - .35) / .45)) : move === 'pass'
        ? ease((Math.abs(toward.y-root.y) / Math.max(.01, Math.abs(toward.x-root.x)) - .85) / .35) : 1;
      const slope = depthWeight * (toward.y-root.y)/(42*root.scale) * ease((speed-1.9)/1.65);
      const drift = depthWeight * ((toward.x-root.x)/(42*root.scale)*dir-lateral) * ease((speed-1.9)/1.65);
      for (const [i,leg] of [m.pose.left,m.pose.right].entries()) {
        const shift = travel[i]*slope - 5.4*Math.abs(slope);
        // Let the trailing shoe finish its plant as the runner starts a seal.
        const lift = sole(m.pose,leg).lift;
        const toeOff = runningSeal && cameraMode === '2k' ? .9 * (1 - ease(lift / 3)) : 0;
        const floor = Math.max(-13, Math.min(shift, 49 + m.pose.hip + lift + toeOff));
        if (depthWeight > 0) stepFloor.set(leg, floor);
        leg[1] += .48*floor;
        if (move === 'run' && m.pose.view === 'front' && !special)
          incomingStride(leg,m.pose.hip,floor,velocity.depth / speed);
        leg[2] += travel[i]*drift;
        leg[0] += travel[i]*drift*.5;
      }
      // Hold the support shoe through a seal cut, releasing it as the heel rises.
      if (runningSeal && cameraMode === '2k') m.pose.sealRoot = { x:p.x, y:p.y, left:0, right:0 };
      if (m.pose.sealRoot && previous?.sealRoot && previous.action === 'run' &&
          previous.dir === dir && previous.view === m.pose.view && dt > 0 && dt <= .035) {
        const lastRoot = cam.project(previous.sealRoot.x, previous.sealRoot.y);
        const mismatch = Math.hypot(p.x-previous.sealRoot.x-p.vx*dt, p.y-previous.sealRoot.y-p.vy*dt) / dt;
        const keep = Math.exp(-dt*8) * ease((mismatch-1)/1.5);
        for (const key of ['left','right'] as const) {
          const leg = m.pose[key], last = previous[key];
          const now = sole(m.pose,leg), prior = sole(previous,last);
          const held = previous.sealRoot[key];
          if (!held && (now.lift > .8 || prior.lift > .8)) continue;
          const dx = prior.x + (lastRoot.x-root.x)*dir/m.pose.scale - now.x;
          const goal = now.lift > .8 ? 0 : clamp(dx,-13,13) * keep;
          const release = now.lift > .8 ? 48*dt : 0;
          const retained = held && Math.abs(goal) < Math.abs(held)
            ? held + clamp(goal-held,-release,release) : goal;
          const shift = retained * ease((speed-1.9)/.5);
          m.pose.sealRoot[key] = shift;
          leg[2] += shift;
          leg[0] += shift*.5;
        }
      }
      // Ease a loaded pass shoe across the profile switch. Follow its
      // previous floor point in the current camera until the heel rises.
      if (move === 'pass' && previous?.action === 'pass' && previous.dir === dir &&
          dt > 0 && dt <= .05) {
        const oldRoot = cam.project(p.x - p.vx * dt, p.y - p.vy * dt);
        const keep = Math.exp(-dt * 25);
        retainPlants(m.pose, previous, (oldRoot.x-root.x)*dir/m.pose.scale, (oldRoot.y-root.y)/m.pose.scale, keep, 8, 5);
      }
    }
    // The gather can redirect velocity twice within three ticks. Ease the
    // shoes through that first cut without delaying the final plant.
    if (approach && previous && previous.dir === dir && dt > 0 && dt < .085 && p.lay < .026) {
      const entry = 1 - ease((p.lay - .004) / .008);
      const fastCut = ease((speed - 4.5) / .9) * (1 - ease((p.lay - .014) / .012));
      const keep = Math.exp(-dt * 22) * Math.max(entry, fastCut);
      for (const side of ['left', 'right'] as const) {
        const leg = m.pose[side], last = previous[side];
        for (let k = 0; k < 5; k++) leg[k] += keep * (last[k] - leg[k]);
        if (stepFloor.has(leg) || stepFloor.has(last))
          stepFloor.set(leg, (1 - keep) * (stepFloor.get(leg) ?? 0) + keep * (stepFloor.get(last) ?? 0));
      }
    }
  }
  // Carry the loaded shoe through a catch or layup cut in court space.
  // The local x axis can reverse as the torso turns into the lane.
  const bounceStep = previous?.action === 'catch' && move === 'dribble' &&
    previous.view === 'back' && m.pose.view === 'back' && cameraMode === '2k';
  if (previous && dt > 0 && dt < .085 && speed > 1.9 && ((approach && p.lay < .032) || bounceStep)) {
    const oldRoot = cam.project(p.x - p.vx * dt, p.y - p.vy * dt), root = cam.project(p.x,p.y);
    const reverse = approach && previous.dir !== dir && previous.view === 'back' && m.pose.view === 'back';
    const keep = reverse ? Math.exp(-dt*4) : Math.exp(-dt*11)*(1-ease((p.lay-.01)/.02));
    retainPlants(m.pose, previous, (oldRoot.x-root.x)*dir/m.pose.scale, (oldRoot.y-root.y)/m.pose.scale, keep, reverse ? 17 : 12, 7, previous.dir * dir);
    // Let the support foot trail a braking runner, then ease it into swing.
    if (approach && previous.action === 'gather' && p.lay < .027 && speed < 4.8) {
      for (const key of ['left','right'] as const) {
        const leg = m.pose[key], now = sole(m.pose,leg), prior = sole(previous,previous[key]);
        if (now.lift > 6 || (now.lift > 1 && !trailingPlant.has(previous[key])) || prior.lift > Math.max(1,now.lift)) continue;
        const dx = prior.x*previous.dir*dir + (oldRoot.x-root.x)*dir/m.pose.scale-now.x;
        const dy = prior.floor+(oldRoot.y-root.y)/m.pose.scale-now.floor;
        const drift = Math.hypot(dx,dy);
        const weight = ease((4.8-speed)/.65)*ease((p.lay-.007)/.005)*(1-ease((p.lay-.019)/.008))*
          (1-ease(now.lift/6))*clamp(drift-72*dt,0,9)/Math.max(.01,drift);
        if (!weight) continue;
        trailingPlant.add(leg);
        leg[2] += weight*dx;
        leg[0] += weight*dx*.5;
        leg[1] += weight*dy*.5;
        stepFloor.set(leg,(stepFloor.get(leg) ?? 0)+weight*dy);
      }
    }
  }
  // A burst during the last approach step can change stride length
  // under a planted shoe. Release the correction when the heel lifts.
  if (approach && previous?.action === 'gather' && dt > 0 && dt <= .05 &&
      previous.dir === dir && p.lay >= .032 && p.lay <= .045) {
    const root = cam.project(p.x,p.y), was = cam.project(p.x-p.vx*dt,p.y-p.vy*dt);
    const keep = Math.exp(-dt*17)*ease((p.lay-.032)/.005);
    retainPlants(m.pose, previous, (was.x-root.x)*dir/m.pose.scale, (was.y-root.y)/m.pose.scale, keep, 3, 3, 1, 20*dt);
    // A sudden stride length change also pulls the swinging foot forward.
    // Include court depth so a head-on swing follows the same arc.
    if (previous.view === m.pose.view) {
      for (const key of ['left','right'] as const) {
        const leg = m.pose[key], last = previous[key];
        const now = sole(m.pose,leg), prior = sole(previous,last);
        const clearance = Math.min(now.lift,prior.lift);
        if (clearance <= 3) continue;
        const step = Math.hypot(now.x-prior.x,1.35*(now.floor-now.lift-prior.floor+prior.lift));
        if (step <= 300*dt) continue;
        const blend = ease((clearance-3)/4)*(1-300*dt/step);
        for (let k=0;k<4;k++) leg[k] += (last[k]-leg[k])*blend;
        // A speed burst near the apex should not restart the heel lift.
        const rise = Math.max(0,last[3]-leg[3])*ease(blend/.25)*.8*ease((clearance-7)/3)*ease((speed-lastSpeed)/1.2);
        leg[3] += rise;
        leg[1] += .5*rise;
        const floor = stepFloor.get(leg) ?? 0;
        stepFloor.set(leg,floor+((stepFloor.get(last) ?? 0)-floor)*blend);
      }
    }
  }
  // Ease the projected bend across a rear-view axis reversal without moving the soles.
  if (approach && previous && p.lay < .01 && dt > 0 && dt < .085 &&
      previous.view === 'back' && m.pose.view === 'back' && cameraMode === '2k') {
    const keep = Math.exp(-dt*18)*(1-ease(p.lay/.01));
    for (const key of ['left','right'] as const) {
      const leg = m.pose[key], prior = previous[key];
      leg[0] += keep * clamp(prior[0]*previous.dir*dir-leg[0],-18,18);
    }
  }
  // The runner transfers onto the final plant. Lift a travelling heel
  // out of the floor while the authored launch stance takes over.
  if (approach && previous && p.lay > .055 && dt > 0 && dt < .085 &&
      speed > 1.9 && cameraMode === 'sideline') {
    const root = cam.project(p.x,p.y), was = cam.project(p.x-p.vx*dt,p.y-p.vy*dt);
    const taper = ease((p.lay-.055)/.05) * (1-ease((p.lay-.145)/.035));
    for (const key of ['left','right'] as const) {
      const leg = m.pose[key], prior = sole(previous,previous[key]), now = sole(m.pose,leg);
      const slide = Math.hypot(prior.x*previous.dir*dir+(was.x-root.x)*dir/m.pose.scale-now.x,
        prior.floor+(was.y-root.y)/m.pose.scale-now.floor);
      const lift = 3.6*taper*ease((slide/(60*dt)-1.5)/2.4);
      const adjust = Math.max(0,lift-now.lift);
      leg[3] -= adjust;
      leg[1] -= .5*adjust;
    }
  }
  if (approach && speed > 1.35) {
    for (const leg of [m.pose.left,m.pose.right]) {
      const x = leg[0]-leg[2], y = leg[1]-leg[3], len = Math.hypot(x,y);
      if (len > 22) {
        leg[0] = leg[2]+x*22/len;
        leg[1] = leg[3]+y*22/len;
      }
    }
  }
  // The left sole changes its local toe offset by 6.8 units when the
  // defender turns from profile to front. Keep the loaded foot in place
  // and unwind the offset as the defender brakes into the shuffle.
  if (illustrated && cameraMode === 'sideline' && defending && previous?.action === 'guard' &&
      previous.dir === dir && m.pose.view === 'front' && dt > 0 && dt <= .035 &&
      !p.air && !p.z && !p.down && !p.stun && !s.ultimate && !s.freeze &&
      (p.actionId === EWebAction.Closeout || p.actionId === EWebAction.GuardShuffleL ||
       p.actionId === EWebAction.GuardShuffleR || p.actionId === EWebAction.GuardStance)) {
    const leg = m.pose.left;
    const start = previous.profile && p.actionId === EWebAction.Closeout && speed > 4.35 &&
      Math.abs(leg[4]) < .25 && sole(previous, previous.left).lift < .8 && sole(m.pose, leg).lift < .8
      ? t : previous.closeoutTurn;
    if (start !== undefined && t - start < .24 && t >= start) {
      const shift = 6.8 * (1 - ease((t-start)/.24)) * (1 - ease(sole(m.pose, leg).lift / 5));
      if (shift > 0) m.pose.closeoutTurn = start;
      leg[2] += shift;
      leg[0] += .5 * shift;
    }
  }

  if (illustrated) {
    contestStride(cam, p, s, m.pose, previous, stepFloor);
    wrapStep(m, m.pose, p, s, cam, stepFloor, sole);
    crossLoad(cam, p, s, m.pose, previous);
    screenWeight(cam, p, s, m.pose, previous, cycle, travel, stepFloor);
    crossoverBase(cam, p, s, m.pose, previous, stepFloor, sole);
    trackFootwear(cam, incomingPlant(p, s), m.pose, s.live, take, p, s);
    strideTransfer(cam, p, s, m.pose, previous, m.runPhase, playerSize, stepFloor, sole);
    if (jumper?.pushOff) pushOffShoes(m.pose, jumper.pushOff);
  }
  if (illustrated && cameraMode === 'sideline') {
    if (take?.name === 'Reverse_Two' && !s.ultimate)
      reverseShoes(m.pose, view !== 'back', ease((take.t - .19) / .34));
    if (take?.name === 'Reverse_One' && !s.ultimate)
      splitShoes(m.pose, ease((take.t - .46) / .14));
    if (previous && p.actionId === EWebAction.Closeout && p.team !== s.team &&
        s.phase === PlayPhase.Carry && speed > 3.5 && !p.air && !p.stun && !p.reach &&
        previous.serial === p.actionSerial && dt <= .085)
      turnBackpedal(previous,m.pose,s.live,dt);
    if (passingBetween && m.pose.view === 'front') markBetweenBase(m.pose);
    if (!authored && !special && previous && (previous.clip === 'Stun' || previous.stunExit))
      startStunExit(cam, p, s, m.pose, previous, speed, velocity, joint, balanceJoint);
    if (m.denial) markDenialTurn(m.pose, m.denial, recoverDeny, t);
    const a = m.pose;
    if (p.id === 'val_kovacs') scoreSupport(a, previous, cam, p, s, dt);
    if (p.actionId === EWebAction.DefenderBite || previous?.stagger)
      staggerReturn(a, previous, cam, p, s, speed, lateral, sole);
    // A slow profile dribble can hold a wide base through the chest-pass gather.
    // Keep the bend on the toe side of the thigh without moving the planted foot.
    if (p.index === s.owner && a.view === 'side' && p.z <= .04 && !p.down && !p.stun &&
        !s.ultimate && speed < 1.9 && a.left[2] <= -4 && a.right[2] >= 4 &&
        ((!a.special && a.modifier === 'none' && p.actionId === EWebAction.Dribble) ||
         (p.actionId === EWebAction.PassChest && p.actionAge < .085 && a.action === 'gather'))) {
      for (const side of [-1, 1] as const) {
        const toe = footDirection(a, side);
        if (toe <= .25) continue;
        const leg = side === 1 ? a.right : a.left, hip = side * 5.4 * a.twist;
        const target = hip + (leg[2] - hip) * .47 + (side === 1 ? 7 : 5.5) * Math.min(1, toe / .75);
        if (target <= leg[0]) continue;
        a.profileLegs ??= { left: [...a.left], right: [...a.right] };
        leg[0] += (target - leg[0]) * (1 - ease((speed - 1.25) / .65));
      }
    }
    // A moving cutoff can finish with the shoes crossed. Unfold that final
    // stride before opening the stationary base. Never delay the pass gather.
    if (p.index === s.owner && a.view === 'side' && s.phase === PlayPhase.Carry &&
        !s.ultimate && !p.air && !p.down && !p.stun && p.z <= .04 && !p.crossAge) {
      if (p.actionId === EWebAction.BallProtect && speed > 2.25 && p.actionAge > .35 &&
          a.left[2] > a.right[2] && Math.abs(sole(a, a.left).x - sole(a, a.right).x) < 10) {
        a.cutoffExit = { time: t };
      } else if (previous?.cutoffExit && previous.dir === a.dir && t > previous.cutoffExit.time &&
          t - previous.cutoffExit.time < .08 && p.actionId === EWebAction.Dribble &&
          speed < 1.9 && a.modifier === 'none' && !a.special && a.left[2] < -8 && a.right[2] > 8 &&
          footDirection(a, -1) > .5 && footDirection(a, 1) > .5) {
        const began = previous.cutoffExit.began ?? t;
        const open = Math.min(1, (t - began) * 17.4);
        if (open < 1) {
          a.cutoffExit = { time: t, began };
          a.profileLegs ??= { left: [...a.left], right: [...a.right] };
          const close = 1 - open;
          a.left[2] += close * (-4.8 - a.left[2]);
          a.left[3] -= 3 * close;
          a.right[2] += close * (11.6 - a.right[2]);
          a.left[0] += close * (3.8 - a.left[0]);
          a.left[1] += close * (-26 - a.left[1]);
          a.right[0] += close * (15 - a.right[0]);
        }
      }
    }
  }
  if (previous && p.z <= .04 && !special && !authored && s.phase === PlayPhase.Shot &&
      p.team !== s.team && !s.ultimate && !s.blocked && cameraMode === '2k')
    releaseContest(m.pose, previous, t, joint);
  denialReach(m.pose, p, s);
  if (p.id === 'amara_okafor') amaraPush(cam, p, s, m.pose, sole);
  plantMina(cam, p, s, m.pose, sole);
  if (p.id === 'mina_takahashi') minaPushOff(cam, p, s, m.pose, sole);
  if (move === 'block' && illustrated && !poster && p.id === 'val_kovacs')
    valBalance(cam, p, s, m.pose, joint(m.pose, 8.6, -22));
  settleFirstStep(cam, p, s, m.pose, playerSize, sole);
  if (post) absorbPost(m.pose, previous, post, cam, joint, balanceJoint, sole, stepFloor);
  if (illustrated) postBalance(cam, p, s, m.pose, previous, post, joint, balanceJoint, sole, stepFloor);
  helixRecovery(cam,s,p,m,m.pose,balanceJoint);
  if (illustrated) airChain(cam, p, s, m.pose, joint, previous);
  const rimHit = cam.goalHits[p.team];
  const aboveFloor = rimHit?.dunk && rimHit.finish?.owner === p.index && rimHit.age < .30;
  if (previous && p.z <= 0.04 && !aboveFloor && previous.action !== 'dunk')
    recordPlants(cam, p, m, previous, m.pose);
  if (moving && previous && illustrated && dt > 0 && dt <= .035 &&
      !s.freeze && !s.paused && previous.action === move && previous.dir === dir &&
      previous.view === view && previous.serial === p.actionSerial) {
    // Keep only the previous endpoints, never a chain of previous poses.
    m.pose.shutter = { left: previous.left, right: previous.right, front: previous.front,
      rear: previous.rear, exposure: 1 / (120 * dt) };
  }
  if (cameraMode === '2k' && m.pose.view === 'back' && m.pose.spine && travel &&
      !p.air && !p.hold && !p.down && !p.stun && !p.crossAge && !special && !s.ultimate &&
      ((move === 'run' && (m.pose.runPitch !== undefined || p.actionId === EWebAction.Jog || p.actionId === EWebAction.Run || p.actionId === EWebAction.Sprint)) ||
       (move === 'dribble' && p.actionId === EWebAction.Dribble && p.index === s.owner))) {
    forwardStride(m.pose, cycle, speed, playerSize, stiff, burst,
      runDepth(speed, forward, -velocity.depth / Math.max(.35,speed)), stepFloor, joint);
  }
  receiveFeet(cam, p, s, m.pose);
  shoulderHeading(cam, p, s, m.pose, paintAcross, paintDepth, previous);
  strideShoulders(cam, p, s, m.pose);
  if (defending) guardChest(cam, p, s, m.pose, paintAcross, paintDepth, m.guardLoad);
  recoverThrowElbow(m.pose, p, s);
  if (m.pose.view === 'back') {
    // A quarter turn fixes which hip is nearer, even as the feet cross.
    // Looking straight upcourt, the recovering heel trails the body.
    // Hold the last screen side through double support and direction flips.
    const a = m.pose;
    const heel = a.left[3] - a.right[3];
    const held = previous?.rearNearLeg ? previous.rearNearLeg * previous.dir * a.dir : -1;
    const diagonal = a.quarter ?? a.faceQuarter;
    a.rearNearLeg = diagonal?.startsWith('torso_back') ? (diagonal.endsWith('right') ? 1 : -1) * a.dir
      : Math.abs(across) > .35 ? Math.sign(across) * a.dir
      : Math.abs(heel) > 3 && speed > .45 && !p.air ? Math.sign(heel) * (velocity.depth > 0 ? -1 : 1)
      : held;
  }
  m.pose.turboWeight = turboWeight;
  return m;
}

function guardLoad(defending: boolean, read: ReturnType<typeof coverage>, previous: number | undefined, dt: number) {
  if (!defending) return;
  const target = read ? Math.max(read.urgency, .64 * read.denial) : 0;
  if (previous === undefined || dt <= 0) return previous ?? target;
  const step = dt * 6.5;
  return previous + clamp(target - previous, -step, step);
}

// A loaded defender hinges at the belt. Keep the clavicles, collar and
// chin on one spine and project only the forward component into depth.
function guardChest(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, across: number, depth: number,
    load = guardLoad(true, coverage(p, s), undefined, 0)) {
  if (!load || a.action !== 'guard' || a.poseAction !== 'guard' || a.boardTurn || a.receiveLook ||
      a.isolated || a.grip || a.ballX !== undefined || a.outletArms || p.air || p.z > .04 || p.down ||
      p.stun || p.reach || p.palm || s.stop || s.ultimate || a.postDepth) return;
  const speed = Math.hypot(p.vx, p.vy);
  const set = (1 - ease((speed - 1.55) / 2.65)) * load;
  if (!set) return;
  const spine = a.spine ??= { ribs: 0, chest: 0, roll: 0 };
  const bend = .24 * set * across * a.dir;
  const elevation = clamp(cam.lens.matrixWorld.elements[9], .08, .7);
  a.lean += bend;
  a.tilt -= .19 * bend;
  spine.height = (spine.height ?? 1) * (1 - set * (.016 + .062 * Math.max(0, depth) * elevation));
  spine.slope = (spine.slope ?? 0) - bend * .69;
  spine.roll += .065 * bend;
  spine.chest += .85 * bend;
  spine.ribs -= 1.42 * bend;
}

// In rear projection the overhead follow-through can fold the elbow into
// the shoulder. Swing it out around the wrist as the throw unwinds.
function recoverThrowElbow(a: Pose, p: PlayerState, s: MatchState) {
  if (a.action !== 'pass' || a.view !== 'back' || p.pose !== 'OB_Pass_Baseball' ||
      s.phase !== PlayPhase.Pass || s.owner !== p.index || p.actionId !== EWebAction.PassChest ||
      s.blocked || s.oop || s.ultimate || p.stun || p.down) return;
  const [sx, sy] = joint(a, 8.6, -22);
  const [ex, ey, handX, handY] = a.rear;
  const length = Math.hypot(ex - sx, ey - sy);
  if (length >= 11 || p.actionPhase <= .16) return;
  const weight = ease((11 - length) / 5) * ease((p.actionPhase - .16) / .25);
  // After release, fold a long cross-body sweep behind the chest so the
  // fingers don't peek above the opposite shoulder without a visible wrist.
  const tuck = Math.min(7, Math.max(0, sx - handX - 13)) * weight *
    clamp((p.actionPhase - .32) / .1) * clamp(((s.playElapsed ?? 0) - .05) / .03);
  const wx = handX + 1.55 * tuck, wy = handY + .65 * tuck;
  const angle = -1.35 + 2.32 * ease((p.actionPhase - .45) / .39);
  const dx = ex + weight * (sx + 9 * Math.cos(angle) - ex) - wx;
  const dy = ey + weight * (sy + 9 * Math.sin(angle) - ey) - wy;
  const reach = 17.5 / Math.max(17.5, Math.hypot(dx, dy));
  a.rear = [...a.rear];
  a.rear[0] = wx + reach * dx;
  a.rear[1] = wy + reach * dy;
  a.rear[2] = wx;
  a.rear[3] = wy;
}

// At low cadence the score reset can end in the middle of a planted stride.
// Project the last support into today's camera, then roll off the toe and
// release the offset over the next two airborne drawings. Keep the original
// gait for blending and leave the tracked shoe yaw alone.
function scoreSupport(a: Pose, previous: Pose | undefined, cam: CourtCamera, p: PlayerState, s: MatchState, dt: number) {
  if (s.phase !== PlayPhase.Inbound || p.team === s.team || p.air || p.stun || p.down || s.ultimate ||
      a.action !== 'run' || a.view !== 'back') return;
  if (p.actionId === EWebAction.CelebrateScore) {
    a.scorePlant = { cam, x: p.x, y: p.y, t: s.live, owner: s.owner, phase: 0 };
    return;
  }
  if (!previous?.scorePlant || p.actionId !== EWebAction.Sprint || p.pose !== 'Celebrate_Score' ||
      previous.dir !== a.dir || footDirection(a, 1) <= .7 || a.right[0] <= a.right[2]) return;
  const prior = previous.scorePlant, age = s.live - prior.t;
  if (age <= 0 || age >= .08 || (!prior.phase && dt <= .045)) return;
  const now = sole(a, a.right);
  let offset: number;
  if (!prior.phase) {
    const before = sole(previous, previous.right);
    if (before.lift > .8 || now.lift > .8) return;
    const origin = cam.project(prior.x, prior.y, 0);
    const drift = (origin.x - a.x) * a.dir / a.scale + before.x - now.x;
    if (drift >= -6 || drift <= -17) return;
    offset = drift * .48;
  } else {
    if (now.lift <= .8) return;
    offset = prior.phase === 1 ? -5.2 : -2.6;
  }
  a.profileLegs = { left: [...a.left], right: [...a.right] };
  const leg = a.right;
  leg[2] += offset;
  leg[0] += offset * .53;
  if (!prior.phase) {
    leg[4] = .045;
    leg[3] = -2 * Math.sin(leg[4]) - 5 * Math.cos(leg[4]);
    leg[1] += 2.2;
  }
  if (prior.phase < 2) a.scorePlant = { ...prior, t: s.live, phase: prior.phase + 1 };
}

interface ReceiptPoint {
  high?: boolean;
  time: number; id: string; x: number; y: number; until: number;
}
const receipts = new WeakMap<CourtCamera, ReceiptPoint>();

// The next action can be a pass, gather or dribble. Wait for a real dribble
// before bridging a catch across the body. Keep the authored shot socket intact.
function blendReceiptGrip(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, m: Motion) {
  if (p.index !== s.owner) return;
  const last = receipts.get(cam);
  if (cam.getCameraMode() !== '2k' || s.phase !== PlayPhase.Carry || s.ultimate || s.stop ||
      (a.action !== 'catch' && a.action !== 'dribble')) {
    if (last) receipts.delete(cam);
    return;
  }
  if (!last && a.action !== 'catch') return;
  const b = ballPoint(cam, s);
  const x = (b.x-a.x)/a.scale, y = (b.y-a.y)/a.scale;
  if (a.action === 'catch') {
    receipts.set(cam, {time:s.live, id:p.id, x, y, until:0});
    return;
  }
  if (!last) return;
  const dt = s.live-last.time, dx = last.x-x, dy = last.y-y;
  if (last.id !== p.id || dt < 0 || dt > .055 || a.view !== 'back' ||
      (last.until ? s.live >= last.until : Math.abs(dx) <= 32 || Math.abs(dy) >= 19)) {
    receipts.delete(cam);
    return;
  }
  // Carry a high hand change across the far hip before the ball descends.
  const high = last.until ? last.high : s.ballZ > .65 && Math.hypot(p.vx,p.vy) < 2 && y-last.y > 10 && last.x*a.dir > 12 && x*a.dir < -12;
  const k = 1 - (high ? 580 : 850)*dt / Math.max(.001, Math.hypot(dx,dy));
  if (k <= 0) { receipts.delete(cam); return; }
  const point = {time:s.live, id:p.id, x:x+dx*k, y:y+dy*(high ? Math.pow(k,.34) : k), high, until:last.until || s.live+(high ? .14 : .09)};
  receipts.set(cam, point);
  const bx = point.x*a.dir/(1+.6*a.squish), by = point.y/(1-a.squish);
  const pose: Pose = {...a, front:[...a.front], rear:[...a.rear], density:0};
  m.pose = pose;
  bindGrip(cam,p,pose,[bx,by]);
  m.wristMoved = true;
  const r = 11*b.scale/a.scale;
  for (const side of [-1,1]) {
    const arm = side === 1 ? pose.rear : pose.front;
    const [sx,sy] = joint(pose,8.6*side,-22);
    const u = (high && side < 0 ? 1 : clamp((side*bx+19)/14)) * (high ? clamp(k*3) : 1);
    const wx = (bx+side*.85*r)*u + arm[2]*(1-u);
    const wy = (by+(high ? -.36 : .36)*r)*u + arm[3]*(1-u);
    const reach = Math.min(1,35.8/Math.hypot(wx-sx,wy-sy));
    arm[2] = sx+(wx-sx)*reach;
    arm[3] = sy+(wy-sy)*reach;
    arm[0] = .5*(sx+arm[2])+side*(high ? 10 : 5);
    arm[1] = .5*(sy+arm[3])+(high ? 2 : 8);
    balanceJoint(arm,sx,sy,arm[2],arm[3],18);
  }
}

// Keep the live arm out of the recovery trace. Never bind a pass before possession.
const reachesBeforePick = new WeakMap<CourtCamera, { index:number; serial:number; id:string; dir:number;
  time:number; distance:number; arm:Arm }>();
function interceptHands(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState): Arm | undefined {
  const prior=reachesBeforePick.get(cam);
  if (s.phase !== PlayPhase.Pass || s.stop || s.ultimate || s.oop || s.blocked || p.team===s.team || p.stun || p.down || p.z>.04) {
    if(prior?.index===p.index)reachesBeforePick.delete(cam);
    return;
  }
  const d=Math.hypot(s.ballX-p.x,s.ballY-p.y);
  const old=prior?.index===p.index&&prior.id===p.id&&prior.serial===p.actionSerial&&prior.dir===a.dir&&s.live>=prior.time&&s.live-prior.time<.09?prior:undefined;
  const entry=p.pose==='Pass_Intercept' && p.actionId===EWebAction.Contest && p.palm>0 && p.actionPartner===s.owner &&
    d<1.72 && Math.hypot(p.vx,p.vy)<=2 && s.ballZ<=1.85 && p.actionAge<1/15 && a.view!=='front';
  if(!old&&!entry)return;
  if(old && old.time===s.live)return old.arm;
  const arm: Arm=[...a.rear];
  const goal=arm.slice(0,4) as number[];
  if(entry && (!old || d<old.distance)){
    const b=ballPoint(cam,s);
    const x=(b.x-a.x)*a.dir/a.scale, y=(b.y-a.y)/a.scale;
    const [sx,sy]=joint(a,8.6,-22);
    const high=Math.max(0,Math.min(1,(-y-48)/15));
    const fade=Math.max(0,Math.min(1,(1.84-d)/1.03));
    const weight=fade*(.84*high+.28*(1-high));
    const wx=Math.max(-4,Math.min(34,x*.80+4));
    const wy=Math.max(-68,Math.min(-39,y+8));
    const distance=Math.max(.001,Math.hypot(wx-sx,wy-sy));
    const bend=Math.sqrt(Math.max(0,13*13-distance*distance/4));
    const target=[(wx+sx)*.5-bend*(wy-sy)/distance,(wy+sy)*.5+bend*(wx-sx)/distance,wx,wy];
    for(let i=0;i<4;i++)goal[i]+=weight*(target[i]-goal[i]);
  }
  const from=(old?.arm??arm).slice(0,4) as number[];
  let pending=false;
  for(let k of [0,2]){
    const limit=Math.min(1,(old?Math.max(1,60*(s.live-old.time)):1)*8/Math.max(.001,Math.hypot(goal[k]-from[k],goal[k+1]-from[k+1])));
    for(const i of [k,k+1] as (0|1|2|3)[]) arm[i]=from[i]+limit*(goal[i]-from[i]);
    pending||=limit<1
  }
  if(!pending && !entry){reachesBeforePick.delete(cam);return}
  const [sx,sy]=joint(a,8.6,-22);
  balanceJoint(arm,sx,sy,arm[2],arm[3],18);
  reachesBeforePick.set(cam,{index:p.index,serial:p.actionSerial,id:p.id,dir:a.dir,time:s.live,distance:d,arm});
  return arm;
}

const highBoard = new WeakMap<CourtCamera, {
  id:string; index:number; serial:number; live:number; dir:number; mode:string; x:number; y:number;
}>();

const turningCatch = new WeakMap<CourtCamera, {
  index:number; serial:number; dir:number; live:number; pose:Pose; x:number; y:number;
}>();

const stoppedCatch = new WeakMap<CourtCamera, { index:number; serial:number; dir:number; live:number }>();

// Keep ball contact continuous between held drawings, inverting the actor's
// squash transform so the wrist reaches the same point even during takeoff.
function reachBall(cam: CourtCamera, s: MatchState, a: Pose, blend?: PoseBlend) {
  const receiving = a.action === 'catch' || a.action === 'rebound';
  const orbital = orbitalGrip(s) || !!driveTell(s) || helixAttached(s);
  if (!orbital && !receiving && a.action !== 'dribble' && a.action !== 'cross' && a.action !== 'gather' && a.action !== 'dunk') return false;
  const b = ballPoint(cam, s);
  const scaleX = a.scale * (1 + a.squish * .6), scaleY = a.scale * (1 - a.squish);
  let x = ((b.x - a.x) * a.dir) / scaleX;
  let y = (b.y - a.y) / scaleY;
  const owner = s.players[s.owner];
  const seat = receiving && catchReturn(cam, s, owner, a, x, y);
  if (seat) {
    [x, y] = seat;
    bindGrip(cam, owner, a, seat);
  }
  const board = a.action === 'gather' && s.phase === PlayPhase.Carry && broadcastPutback(cam, owner, s);
  if (board) {
    // Secure above the brow, absorb at chin height, then extend on the second jump.
    const high = owner.air > 0 ? ease(owner.z / 1.15) : 0;
    const lift = ease((owner.lay - .09) / .285);
    x = 18 + 2 * lift;
    y = -63 - 19 * high - 34 * lift;
    bindGrip(cam, owner, a, [x, y]);
  }
  // The generic hold path can rise while the shooter is still crouched.
  // Move the held ball and both palms together, including between pose ticks.
  if ((a.action === 'gather' || receiving) && s.phase === PlayPhase.Carry) {
    const [cx, cy] = joint(a, 0, -22);
    const distance = Math.hypot(x - cx, y - cy);
    // The final step-back bounce is still rising below a free hand.
    const bouncing = owner?.actionId === EWebAction.StepBack && owner.actionAge < .05;
    const span = receiving ? 32 : bouncing ? 41 : a.ballHand && a.ballHand !== 'both' ? 29 : 34;
    if (distance > span) {
      x = cx + (x - cx) * span / distance;
      y = cy + (y - cy) * span / distance;
      bindGrip(cam, s.players[s.owner], a, [x, y]);
    }
  }
  let trailing = 0;
  const lastBoard = a.action === 'rebound' && owner ? motions.get(owner.index)?.risingBoard : undefined;
  // Possession changes without starting a new rebound action. Lift the ball and palms together.
  if (a.action === 'rebound' && owner?.pose === 'Rebound_Catch' && s.phase === PlayPhase.Carry &&
      !s.ultimate && !s.oop && !s.blocked && owner.air) {
    const last = lastBoard;
    if (last && owner.z > last.z && last.cam === cam && last.mode === cam.getCameraMode() && last.serial === owner.actionSerial &&
        last.dir === a.dir && last.view === a.view && s.live > last.time && s.live-last.time < .118) {
      const w = 1-ease((s.live-last.time)/.118);
      trailing = w;
      x += (last.x-x)*w;
      y += (last.y-y)*w;
      bindGrip(cam,owner,a,[x,y]);
    }
  }
  let turnFrom:Pose | undefined;
  let turnStep = 0;
  // The shoulder socket shifts outward on the rear-to-profile drawing.
  // Carry both palms through that shift before solving the elbows.
  if (a.action === 'catch' && cam.getCameraMode() === 'sideline' && s.phase === PlayPhase.Carry &&
      owner.actionId === EWebAction.CatchBall && owner.actionPartner >= 0 && owner.actionPhase > .7 &&
      Math.hypot(owner.vx,owner.vy) > 1.35 &&
      !owner.air && !s.ultimate && !s.oop && !s.blocked && !s.stop && !seat) {
    const prev = turningCatch.get(cam);
    const dt = prev ? s.live-prev.live : 0;
    let track = a.view === 'back';
    if (prev && a.view === 'side' && prev.index === owner.index && prev.serial === owner.actionSerial &&
        prev.dir === a.dir && dt >= 0 && dt < .045 && x > prev.x && y > prev.y) {
      const step = Math.min(1, 156 * dt / Math.hypot(x-prev.x,y-prev.y));
      if (step < 1 && (prev.pose.view === 'side' || x-prev.x > 5)) {
        x = prev.x + (x-prev.x)*step;
        y = prev.y + (y-prev.y)*step;
        bindGrip(cam,owner,a,[x,y]);
        // Unwind the rear lean through upright as the receiver opens into profile.
        const limit = 9.6 * dt;
        a.lean = prev.pose.lean + clamp(a.lean-prev.pose.lean,-limit,limit);
        turnFrom = prev.pose;
        turnStep = 480 * dt;
        track = true;
      }
    }
    if (track) turningCatch.set(cam,{index:owner.index,serial:owner.actionSerial,dir:a.dir,live:s.live,pose:a,x,y});
    else if (prev) turningCatch.delete(cam);
  }
  const rise = putbackRise(cam, owner, s, a, x, y);
  if (rise) {
    [x, y] = rise;
    bindGrip(cam, owner, a, rise);
  }
  const tuck = putbackTuck(cam, s, a, owner, x, y);
  if (tuck) {
    [x, y] = tuck;
    bindGrip(cam, owner, a, tuck);
  }
  if (a.action === 'gather' && owner?.actionId === EWebAction.Putback && s.phase === PlayPhase.Carry) {
    const prev = highBoard.get(cam);
    if (prev && prev.id === owner.id && prev.index === owner.index && a.dir === prev.dir &&
        prev.mode === cam.getCameraMode() && ((owner.actionSerial-prev.serial)&65535) === 1 &&
        a.view === 'back' && s.live > prev.live && s.live-prev.live < .09) {
      const w = 1-ease((s.live-prev.live)/.09);
      x += (prev.x-x)*w*(Math.abs(prev.x) < 8 ? .48 : 1); // Clear the head on a central catch.
      y += (prev.y-y)*w;
      bindGrip(cam,owner,a,[x,y]);
    }
  }
  const take = a.action === 'dunk' ? dunkFrame(s) : undefined;
  if (!take && a.action !== 'cross' && a.ballX === x && a.ballY === y) return false;
  // The player may gain possession mid-crossover without changing action.
  if (a.ballX === undefined) a.density = 0;
  a.ballX = x;
  a.ballY = y;
  const r = 11 * b.scale / scaleY, rx = 11 * b.scale / scaleX;
  const handle = ultimateHandle(s,r);
  if (helixAttached(s)) {
    helixArms(a,s,x,y,r);
    settleSprintArms(cam,s,a);
    return true;
  }
  if (handle && handle.weight===1) {
    ultimateArms(a,handle,x,y,r);
    return true;
  }
  if (orbital) {
    // The hand tile ends at the palm. Seat both palms just inside the rim
    // of the ball and swing the elbows out as it passes the shoulders.
    const raise = clamp((-y - 69) / 37);
    const cup = (side: number): Arm => {
      const [sx, sy] = a.illustrated ? joint(a, side * 8.6, -22) :
        joint(a, side * 12 * look(s.players[s.owner].id, s.team).build, -25);
      const angle = side < 0 ? 1.32 : .55;
      const wx = x + side * rx * Math.cos(angle) * .94;
      const wy = y + r * Math.sin(angle) * .94;
      // Fold below the ball at the chest and open into the follow-through.
      const ex = (sx + wx) / 2 + side * (4 + 6 * Math.sin(Math.PI * raise));
      const ey = (sy + wy) / 2 + 12 * (1 - raise);
      return [ex, ey, wx, wy, 'open', side < 0 ? .22 : -.7];
    };
    a.front = cup(-1);
    a.rear = cup(1);
    const pickup = orbitalCatch(cam, s);
    if (pickup) {
      // Roll the dribbling hand over the rising ball, then close the guide.
      const t = pickup.age, u = clamp((t - .03) / .16);
      const both = clamp((t - .035) / .095), blend = clamp((t - .18) / .11);
      for (const side of [-1, 1]) {
        const arm = side === 1 ? a.rear : a.front;
        const angle = side === 1 ? -2.12 + 2.67 * u : Math.PI - 1.82 * u;
        const [sx, sy] = joint(a, side * 8.6, -22);
        const reach = side === 1 ? 1 : both;
        const wx = (x + rx * .94 * Math.cos(angle)) * reach;
        const wy = -40 + (y + r * .94 * Math.sin(angle) + 40) * reach;
        const ex = side === 1 ? sx + 5 - 7 * Math.sin(Math.PI * u) : (sx + wx) * .5 - 8;
        const ey = side === 1 ? sy + 14.5 : (sy + wy) * .5 + 6;
        const key = [ex, ey, wx, wy];
        for (const i of [0, 1, 2, 3] as const) arm[i] = key[i] + (arm[i] - key[i]) * blend;
        balanceJoint(arm, sx, sy, arm[2], arm[3], 17.5);
      }
    }
    return true;
  }
  if (take) {
    const d = look(s.players[s.owner].id, s.team);
    const reaching = (s.dunkClip !== 'PartnerMonsterDunk' || (s.playElapsed ?? 0) > .045)
      && (s.playElapsed ?? 0) < (s.dunkCatch ?? 0);
    // Follow the ball with the airborne body when the held drawing falls
    // behind the live arc. Keep the ball and rim fixed in court space.
    if (!reaching && a.illustrated) {
      let side = take.weights[0] > take.weights[1] ? -1 : 1;
      if (take.weights[0] === 1 && take.weights[1] === 1) {
        // Both hands must reach the same ball, including the far shoulder.
        const [lx, ly] = joint(a, -8.6, -22), [rx, ry] = joint(a, 8.6, -22);
        if (Math.hypot(x-lx,y-ly) > Math.hypot(x-rx,y-ry)) side = -1;
      }
      const [sx, sy] = joint(a, side * 8.6, -22);
      const dx = x - sx, dy = y - sy, distance = Math.hypot(dx, dy);
      const excess = Math.min(10, distance - wristRadius - .78 * r);
      if (excess > 0) {
        const shift = excess / distance;
        a.x += dx * shift * a.dir * a.scale * (1 + a.squish * .6);
        a.y += dy * shift * a.scale * (1 - a.squish);
        x -= dx * shift;
        y -= dy * shift;
        a.ballX = x;
        a.ballY = y;
      }
    }
    dunkArms(a, take, reaching ? take.x : x, reaching ? a.hip + take.y : y, r,
      side => a.illustrated ? joint(a, side * 8.6, -22) : joint(a, side * 12 * d.build, -25));
    swingTom(a, cam, owner, s, facing(cam, owner).dir, x, y, r, joint, balanceJoint);
    if (handle) ultimateArms(a,handle,x,y,r);
    return true;
  }
  if (receiving) {
    // The painted fingers extend past the wrist. Cup the lower quadrants
    // and fold the elbows below the ball as it comes into the chest.
    const roll = a.action === 'catch' ? clamp((y + 56) / 18) : 0;
    const cup = (side: number): Arm => {
      const [sx, sy] = joint(a, side * 8.6, -22);
      // Roll the far hand onto the crown to start the first bounce.
      const angle = .47 - roll * (side > 0 ? 2.42 : .6);
      const wx = x + side * rx * Math.cos(angle) * 1.05, wy = y + r * Math.sin(angle) * 1.05;
      const fold = clamp(1 - Math.hypot(wx - sx, wy - sy) / 32);
      const cradle = side > 0 ? clamp((y + 94) / 23) * (1 - roll) : 0;
      return [(sx + wx) / 2 + side * 5 - cradle * 3, (sy + wy) / 2 + 3 + 14 * fold + cradle * 6,
        wx, wy, 'open', -.3 * side];
    };
    a.rear = cup(1);
    a.front = cup(-1);
    if (turnFrom && turnFrom !== a) {
      // Keep the new wrist and foot targets while the bends follow the turn.
      for (const key of ['left','right','front','rear'] as const) {
        const old = turnFrom[key], limb = a[key];
        const d = Math.hypot(limb[0]-old[0],limb[1]-old[1]);
        const limit = key === 'front' || key === 'rear' ? turnStep * .55 : turnStep;
        if (d <= limit) continue;
        limb[0] = old[0] + (limb[0]-old[0])*limit/d;
        limb[1] = old[1] + (limb[1]-old[1])*limit/d;
        if (key === 'left' || key === 'right') {
          const hx = (key === 'left' ? -5.4 : 5.4) * a.twist;
          const t = clamp((limb[1]-a.hip-1) / Math.max(1,limb[3]-a.hip-1));
          limb[0] = Math.max(limb[0],hx+(limb[2]-hx)*t+2);
        }
      }
    }
    if (trailing && lastBoard) {
      const last = lastBoard;
      for (const side of ['front','rear'] as const) {
        const arm = a[side];
        arm[0] += (last[side][0]-arm[0]) * trailing * .65;
        arm[1] += (last[side][1]-arm[1]) * trailing * .65;
      }
    }
    if (a.action === 'catch' && owner.id === 'val_kovacs' && valReceive(cam,s)?.incoming) cradle(a);
    // On a front-to-profile stop, release the far palm before the first
    // bounce. Lead with the elbow so the forearm clears the ball.
    if (a.illustrated && owner.actionId === EWebAction.CatchBall && s.phase === PlayPhase.Carry &&
        cam.getCameraMode() === 'sideline' && owner.actionPartner >= 0) {
      if (a.view === 'front' && Math.hypot(owner.vx, owner.vy) < 2.5)
        stoppedCatch.set(cam, { index:owner.index, serial:owner.actionSerial, dir:a.dir, live:s.live });
      const stop = stoppedCatch.get(cam);
      if (stop && a.view === 'side' && stop.index === owner.index && stop.serial === owner.actionSerial &&
          stop.dir === a.dir && s.live > stop.live && s.live - stop.live < .2 &&
          ((s.ballY-owner.y)*owner.faceX - (s.ballX-owner.x)*owner.faceY)*a.dir > .26) {
        const low = ease((s.live - stop.live) / .05) * ease((x - 16) / 10) * ease(roll / .6);
        const lead = low * clamp((owner.actionPhase - .68) / .31);
        const tuck = low * clamp((owner.actionPhase - .7) / .32);
        a.rear[0] *= 1 - lead;
        a.rear[1] += (a.hip - 14 - a.rear[1]) * lead + 24*lead*(1-lead);
        a.rear[2] += (10 - a.rear[2]) * tuck;
        a.rear[3] += (a.hip - 8 - a.rear[3]) * tuck - 18*tuck*(1-tuck);
      }
    }
    // Once the near palm controls the tipoff, draw the far hand
    // back toward the ribs before the first bounce.
    if (a.illustrated && a.view === 'side' && cam.getCameraMode() === 'sideline' &&
        s.phase === PlayPhase.Carry && s.message === 'TIPOFF' && owner.actionPartner < 0 &&
        owner.actionId === EWebAction.CatchBall && owner.actionPhase > .59 && roll > 0 &&
        ((s.ballY-owner.y)*owner.faceX - (s.ballX-owner.x)*owner.faceY)*a.dir > .26) {
      const low = ease((x - 16) / 10) * ease(roll / .6);
      const lead = low * ease((owner.actionPhase - .59) / .36);
      const tuck = low * ease((owner.actionPhase - .64) / .36);
      a.rear[0] += (-3 - a.rear[0]) * lead;
      a.rear[1] += (a.hip - 14 - a.rear[1]) * lead;
      a.rear[2] += (6 - a.rear[2]) * tuck;
      a.rear[3] += (a.hip - 4 - a.rear[3]) * tuck - 32*tuck*(1-tuck)*(1-tuck);
    }
  } else if (a.action === 'dunk') {
    const side = x < 0 ? -1 : 1;
    const ballArm: Arm = [x * 0.51 + 12 * side, (a.hip - 19 + y + r) * 0.5, x - 2 * side, y + r, 'open', side * 0.3];
    a.rear = side > 0 ? ballArm : [22, a.hip - 14, 35, a.hip - 3, 'open', 2.6];
    a.front = side < 0 ? ballArm : [-23, a.hip - 15, -34, a.hip - 3, 'open', -2.6];
    if (s.sky && s.players[s.owner].id === 'val_kovacs') {
      const [sx, sy] = joint(a, 12 * side * look('val_kovacs', s.team).build, -25);
      ballArm[0] = (sx + ballArm[2]) / 2 + 5 * side;
      ballArm[1] = (sy + ballArm[3]) / 2 + 3;
      const free: Arm = [-21 * side, a.hip - 15, -33 * side, a.hip - 21, 'open', -1.32 * side];
      if (side > 0) a.front = free;
      else a.rear = free;
    }
  } else if (board) {
    // Use the same elbow pole before and after the authored grip engages.
    const lift = ease((-y - 63) / 33);
    for (const side of [-1, 1]) {
      const arm = side < 0 ? a.front : a.rear;
      const wx = x + side * rx * .8, wy = y + r * .55;
      const root = joint(a, 8.6 * side, -22);
      const [ex, ey] = elbow(root, wx, wy, side, Math.atan2(1, side * (.45 + 1.4 * lift)));
      arm[0] = ex; arm[1] = ey; arm[2] = wx; arm[3] = wy;
    }
  } else if (a.action === 'gather' && a.ballHand) {
    // Retarget the authored grip in sprite space. Advance the elbow by
    // half the wrist delta so the bend survives repeated live IK samples.
    const both = a.ballHand === 'both';
    const seat = (arm: Arm, side: number) => {
      const wx = x + side * rx * (both ? .84 : .18);
      const wy = y + r * (both ? .48 : .94);
      arm[0] += (wx - arm[2]) * .5;
      arm[1] += (wy - arm[3]) * .5;
      arm[2] = wx;
      arm[3] = wy;
    };
    const front = (a.ballHand === 'left') !== (a.view === 'front');
    if (both || front) seat(a.front, -1);
    if (both || !front) seat(a.rear, 1);
    if (owner.actionId === EWebAction.StepBack) receiveRetreat(a, owner, x, y, r, blend?.from);
  } else if (a.action === 'gather') {
    a.rear = [26, a.hip - 13, x + rx * .8, y + r * .55, 'open', 0.25];
    a.front = [5, a.hip - 10, x - rx * .8, y + r * .55, 'open', 1.05];
  } else {
    const side = x < 0 ? -1 : 1;
    const owner = s.players[s.owner];
    const build = look(owner.id, owner.team).build;
    if (a.action === 'cross') {
      if (spinArms(a, owner, x, y, r, balanceJoint)) return true;
      if (a.illustrated && crossArms(cam, owner, s, a, x, y, r, joint)) return true;
      handleArms(a, owner, x, y, r, build, !!a.illustrated, balanceJoint);
      return true;
    }
    // Cup the crown at the apex, then let the ball leave the fingertips.
    // The radius already includes the on-court ball scale.
    const wrist = Math.min(a.hip + 6, y - r + 1.65 * build);
    const fold = clamp((a.hip + 4 - wrist) / 16);
    const [shoulderX, shoulderY] = joint(a, side * 12 * build, -25);
    const palmX = x - side * 5.1 * build;
    const armOnBall: Arm = [
      (shoulderX + palmX) * 0.5 - side * 3.8 * fold,
      (shoulderY + wrist) * 0.5 + 6.8 * fold,
      palmX, wrist, side > 0 ? 'flick' : 'open', side > 0 ? 0.6 - 0.54 * fold : -2.2 + 0.39 * fold,
    ];
    if (owner.id === 'mina_takahashi' && boardPickup(cam, s, owner, a, x, y, r, armOnBall, joint, balanceJoint)) {
      // Show the turn on the last dribble even when 15 Hz skips the next drawing.
      if (cam.getCameraMode() === '2k' && a.view === 'front' && a.dir === 1 && owner.vx > 1) {
        a.boardTurn = owner.vy > -.35 ? 'profile' : 'quarter';
        a.square = false;
      }
      return true;
    }
    if (side > 0) a.rear = armOnBall;
    reboundHands(cam, a, x, wrist, armOnBall, joint);
  }
  // Blend the dunk's free arm while keeping the grip on its socket.
  if (blend && a.action === 'dunk') {
    const free = x < 0 ? 'rear' : 'front';
    blendArm(blend.from[free], a[free], blend.weight);
  }
  return true;
}

// Open the folded sleeve along the shoulder-to-wrist line without moving the palm.
function denialReach(a: Pose, p: PlayerState, s: MatchState) {
  if (p.id !== 'dani_reyes' || p.actionId !== EWebAction.DenyStance || a.action !== 'run' ||
      p.team === s.team || p.index === s.owner || p.air || p.z || p.stun || p.down || s.ultimate ||
      a.ballX !== undefined || (a.view !== 'side' && a.view !== 'back')) return;
  const [ex, ey, wx, wy] = a.front;
  const length = Math.hypot(wx - ex, wy - ey);
  const minimum = 7.8;
  if (length >= minimum) return;
  const [x, y] = joint(a, -8.6, -22);
  const dx = wx - x, dy = wy - y, span = Math.hypot(dx, dy);
  if (span < 16 || span > 25.75) return;
  const offset = ((ey - y) * dx - (ex - x) * dy) / span;
  const bend = a.view === 'back' && offset > 0 ? Math.min(7.7, offset + .67 * (minimum - length)) : offset;
  const reach = span - Math.sqrt(Math.max(0, minimum ** 2 - bend ** 2));
  const upper = Math.hypot(reach, bend);
  if (upper > 17 || upper < 11) return;
  a.front = [x + (dx * reach - dy * bend) / span, y + (dy * reach + dx * bend) / span,
    wx, wy, a.front[4], a.front[5]];
}

function joint(a: Pose, x: number, y: number): Point {
  if (y <= -22) a = secureProfiles.get(a) ?? a;
  if (a.hookDepth != null && y === -22) x *= .87*a.hookDepth/Math.max(.2,a.twist);
  // Interpolate the dribbling sleeve through the rear view boundary.
  if (a.dribbleShoulder && y === -22 && x && a.action === 'dribble' && !a.receiveLook &&
      (a.dribbleShoulder.guard == null || Math.sign(x) === a.dribbleShoulder.guard && 'attackLoad' in a)) {
    const {from, weight} = a.dribbleShoulder;
    x += (Math.sign(x) * from / Math.max(.2, a.twist) - x) * weight;
  }
  // During a reception the paint slots exchange once the far side of the
  // shirt becomes visible. Project each physical clavicle through profile
  // instead of exchanging two already separated shoulder positions.
  if (a.receiveLook && y === -22 && x) {
    const {depth, weight} = a.receiveLook;
    const dot = a.view === 'back' ? -depth : depth;
    x *= 1 + weight * (dot / Math.max(.2, a.twist) - 1);
  }
  // Clavicle glides under the jersey before the free hand follows.
  if (a.guardRoll !== undefined && y === -22 && x) y += Math.sign(x) * a.guardRoll * 1.4;
  if (a.spine && y <= -22) {
    const shoulderX = x * a.twist;
    x += (a.spine.chest + (-22 - y) * a.spine.roll) / a.twist;
    y += shoulderX * (a.spine.slope ?? 0);
    y *= a.spine.height ?? 1;
  }
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  return [x * a.twist * cos - y * sin, a.hip + x * a.twist * sin + y * cos];
}

// Keep authored bends inside the intersection of the two reach circles.
// Pull only an outlying joint toward the midpoint, preserving the bend side
// and the wrist or planted foot. A neutral arm segment is about 17 units.
function balanceJoint(limb: Arm | Leg, sx: number, sy: number, wx: number, wy: number, limit: number) {
  const dx = wx - sx, dy = wy - sy;
  const mx = dx * .5, my = dy * .5;
  const bx = limb[0] - sx - mx, by = limb[1] - sy - my;
  const bend = bx * bx + by * by;
  const dot = Math.abs(mx * bx + my * by);
  const room = limit * limit - mx * mx - my * my;
  if (bend + 2 * dot <= room) return;
  const t = room <= 0 ? 0 : room / (Math.sqrt(dot * dot + bend * room) + dot);
  limb[0] = sx + mx + bx * t;
  limb[1] = sy + my + by * t;
}

// A full extension is 34 units. Leave a little room for action smears
// while keeping a small elbow bend at the end of the reach.
const wristRadius = 35.5;
function balancePose(a: Pose, p: PlayerState, armsOnly = false, airCatch = false) {
  // Keep both soles planted on the transition to standing. Lower the pelvis
  // only if a straightened pair of 22-unit leg segments cannot reach.
  const settling = !armsOnly && a.illustrated && (airCatch || a.poseAction === 'idle' || a.poseAction === 'dribble' ||
    a.poseAction === 'rebound' || a.action === 'pass' || a.poseAction === 'run' || isDelivery(p.actionId));
  if (settling) {
    for (const sign of [-1, 1]) {
      const foot = sign < 0 ? a.left : a.right;
      const dx = foot[2] - sign * 5.4 * a.twist;
      a.hip = Math.max(a.hip, foot[3] - 1 - Math.sqrt(Math.max(0, 44*44 - dx*dx)));
    }
  }
  const span = a.illustrated ? 8.6 : 12 * look(p.id, p.team).build;
  for (const side of [-1, 1]) {
    const limb = side < 0 ? a.front : a.rear;
    const [sx, sy] = joint(a, side * span, a.illustrated ? -22 : -25);
    const dx = limb[2] - sx, dy = limb[3] - sy;
    if (dx * dx + dy * dy > wristRadius * wristRadius) {
      const reach = wristRadius / Math.hypot(dx, dy);
      limb[0] -= dx * (1 - reach) * .5;
      limb[1] -= dy * (1 - reach) * .5;
      limb[2] = sx + dx * reach;
      limb[3] = sy + dy * reach;
    }
    balanceJoint(limb, sx, sy, limb[2], limb[3], 18);
    // Keep the elbow visible when the rising wrist passes it in projection.
    if (a.illustrated && a.view === 'back' && p.actionId === EWebAction.Closeout && !p.air && !p.palm && !p.reach) {
      const length = Math.hypot(limb[2]-limb[0], limb[3]-limb[1]);
      const span = Math.hypot(dx, dy);
      if (length < 9 && span > 8 && span < 24) {
        const reach = Math.min(16, span - 4);
        const bend = Math.sqrt(Math.max(0, 64 - (span - reach)**2));
        const amount = clamp((9 - length)/5);
        limb[0] += amount * (sx + (dx*reach - side*dy*bend)/span - limb[0]);
        limb[1] += amount * (sy + (dy*reach + side*dx*bend)/span - limb[1]);
      }
    }
    if (a.illustrated && !armsOnly) {
      const leg = side < 0 ? a.left : a.right;
      const foot = sole(a, leg);
      if (settling) {
        const depth = (runShoe(leg)?.blend ?? 0) * (stepFloor.get(leg) ?? 0);
        balanceJoint(leg, side * 5.4 * a.twist, a.hip + 1, leg[2], leg[3] + depth, 22);
      }
      else balanceJoint(leg, side * 5.4 * a.twist, a.hip + 1, foot.x, foot.floor - foot.lift, 31);
    }
  }
}

const reverseViews = new WeakMap<object, 'front' | 'back'>();

// The sim enters Inbound on the exact scoring tick. Carry the last take
// through contact in camera space, without delaying possession or the clock.
function finishContact(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion): Motion {
  const hit = cam.goalHits[p.team];
  const taking = s.phase === PlayPhase.Dunk && s.owner === p.index;
  const source = taking ? s : hit?.finish;
  if (!source || source.owner !== p.index || !source.playDuration ||
      (!taking && (s.phase !== PlayPhase.Inbound || !hit?.dunk))) return m;
  const t = taking ? (source.playElapsed ?? 0) - source.playDuration : hit!.age;
  if (t < -.23 || t >= .83 || (taking && (source.playElapsed ?? 0) < (source.dunkCatch ?? 0))) return m;
  const take = dunkFrame(source);
  if (!take) return m;
  const reverse = !source.ultimate && take.name.startsWith('Reverse_');
  const two = reverse && take.name === 'Reverse_Two';
  if (t >= .42) {
    if (reverse && settleReverse(m.pose!, balanceJoint, t, t >= .55 || cam.getCameraMode() === '2k' ? hit : undefined, two))
      m.wristMoved = true;
    return m;
  }
  const lock = ease((t + .23) / .15), release = ease((t - .18) / .24);
  const weight = lock * (1 - release);
  const old = m.pose!;
  const a = { ...old, density: 0, left: [...old.left] as Leg, right: [...old.right] as Leg };
  const mix = (x: number, y: number, w = weight) => x + (y - x) * w;
  // Keep the grip on the original approach
  // side until the hand has let go and both feet are down.
  const facingDir = facing(cam, source.players[p.index]).dir;
  const dir = !taking && hit && source.dunkClip === 'PartnerMonsterDunk' && cam.getCameraMode() === '2k'
    ? (hit.landingDir ??= facingDir) : facingDir;
  const lip = rimLip(cam, source, p.team);
  const ball = taking ? ballPoint(cam, s) : undefined;
  const releasePoint = two && !taking && t < .075 ? cam.project(s.ballX, s.ballY, s.ballZ) : undefined;
  const frame = sample(take.name, .72);
  const both = frame.weights[0] && frame.weights[1];
  // Preserve the take's hand across the change of possession.
  const palm = both ? 0 : frame.weights[0] ? -1 : 1;
  const height = ball ? Math.min(lip.y, ball.y) : lip.y;
  a.dir = dir;
  a.squish *= 1 - weight;
  a.hip = mix(a.hip, -47);
  a.lean = mix(a.lean, palm < 0 ? .21 : .075);
  a.twist = mix(a.twist, .87);
  if (reverse && !taking && t < .36) {
    // Keep the reverse through the rim grab, then turn back on the descent.
    const held = reverseViews.get(hit!) ?? (facing(cam, source.players[p.index]).depth < -.34 ? 'front' : 'back');
    reverseViews.set(hit!, held);
    if (two) reverseShoes(a, held === 'back', 1 - ease((t - .15) / .21));
    else if (take.name === 'Reverse_One') splitShoes(a, 1 - ease((t - .13) / .23));
    if (t < .238 || old.view !== held) {
      a.view = t < .238 ? held : 'side';
      a.profile = a.view === 'side';
      if (old.view !== held) a.twist *= 1 - .34 * ease((t - .16) / .12) * (1 - ease((t - .28) / .10));
    }
  }
  const reach = both ? 13 : palm < 0 ? 18 : 22;
  a.x = mix(a.x, lip.x - dir * a.scale * reach);
  const floor = cam.project(p.x, p.y).y;
  a.y = mix(a.y, Math.min(height + a.scale * (95 + 5 * ease(t / .13)), floor + 10 * a.scale));
  if (ball) {
    a.ballX = (ball.x - a.x) * a.dir / a.scale;
    a.ballY = (ball.y - a.y) / a.scale;
  }
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    const kick = dunkFollowThrough(take.name, t, side, a.hip);
    for (let j = 0; j < 5; j++) leg[j] = mix(leg[j], kick[j]);
    if (take.fromHandle || take.name === 'Air_Mail' || take.name === 'Ricochet') {
      const sx = side*5.4*a.twist, sy = a.hip+1;
      const reach = Math.max(1,Math.hypot(leg[2]-sx,leg[3]-sy)/44);
      leg[2]=sx+(leg[2]-sx)/reach;
      leg[3]=sy+(leg[3]-sy)/reach;
      balanceJoint(leg,sx,sy,leg[2],leg[3],22);
    }
  }
  // Preserve the reverse descent, then keep the lower sole planted as the
  // backboard springs back. Solve the wrists against the rim afterwards.
  if (reverse && !taking && p.z === 0) {
    const lift = Math.min(sole(a, a.left).lift, sole(a, a.right).lift);
    const planted = floor + lift * a.scale * (1 - a.squish);
    a.y = mix(Math.min(a.y, planted), planted, ease((t - .10) / .10));
  }
  // Plant the lower shoe before solving the hook against the rim.
  if (!taking && source.dunkClip === 'PartnerMonsterDunk') {
    const low = Math.min(sole(a, a.left).lift, sole(a, a.right).lift);
    const planted = floor + low * a.scale * (1 - a.squish);
    a.y = mix(Math.min(a.y, planted), planted, ease((t - .15) / .18));
  }
  if (!taking && p.id === 'ji_yeon_park' && p.pose === 'Celebrate_Score') {
    const lift = Math.min(sole(a, a.left).lift, sole(a, a.right).lift);
    const planted = floor + lift * a.scale * (1 - a.squish);
    a.y = mix(Math.min(a.y, planted), planted, ease((t - .06) / .06));
  }
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'front' : 'rear';
    const grip = !palm || palm === side;
    const anchor = rimLip(cam, source, p.team, both ? side * .76 : 0);
    const over = ease((t + .065) / .065);
    const hook = (anchor.x - a.x) * a.dir / a.scale + (both ? side * 3 : 0);
    let wx = grip ? mix((a.ballX ?? hook) + (both ? side * 5 : -2), hook, over) : side * 32;
    let wy = grip ? mix((a.ballY ?? -95) - 5, (anchor.y - a.y) / a.scale + 2, over) : a.hip - 8;
    if (two && ball) {
      const radius = 11 * ball.scale / a.scale;
      wx = a.ballX! + side * .82 * radius;
      wy = a.ballY! + (.42 - .70 * lock) * radius;
    } else if (two) {
      const other = rimLip(cam, source, p.team, -side * .76);
      const point = (anchor.x - other.x) * side * a.dir < 0 ? other : anchor;
      wx = (point.x - a.x) * a.dir / a.scale + side * 1.5;
      wy = (point.y - a.y) / a.scale + 1;
      if (releasePoint) {
        const open = ease(t / .075);
        wx = mix((releasePoint.x - a.x) * a.dir / a.scale + side * 6.5, wx, open);
        wy = mix((releasePoint.y - a.y) / a.scale - 2, wy, open);
      }
    }
    const shoulder = a.illustrated ? joint(a, side * 8.6, -22) : joint(a, side * 12 * look(p.id, p.team).build, -25);
    const [ex, ey, x, y] = elbow(shoulder, wx, wy, side);
    const arm: Arm = [ex, ey, x, y, 'open', Math.atan2(y - ey, x - ex) + Math.PI / 2];
    if (two && ball) {
      // The torso is moving towards the rim. Blend the bend, keeping the
      // fingertips on the ball in its current projected position.
      arm[0] = mix(old[name][0], arm[0], lock);
      arm[1] = mix(old[name][1], arm[1], lock);
    } else blendArm(old[name], arm, grip ? lock * (1 - ease((t - .195) / .16)) : weight);
    a[name] = arm;
  }
  balancePose(a, p, false, p.actionId === EWebAction.Dunk_AlleyOop && !s.ultimate &&
    cam.getCameraMode() === 'sideline');
  if (!taking && source.dunkClip === 'VerticalMonsterDunk' && a.y > floor) {
    // Let the knees absorb the descent while the grip stays at the rim.
    const sink = (a.y - floor) / (a.scale * (1 - a.squish));
    a.y = floor;
    a.hip += sink;
    for (const arm of [a.front, a.rear]) {
      arm[1] += sink;
      arm[3] += sink;
    }
    for (const side of [-1, 1]) {
      const leg = side < 0 ? a.left : a.right;
      const bend = Math.max(0, sink + leg[3] + 5);
      leg[0] += side * .53 * bend;
      leg[1] += sink - .5 * bend;
      leg[3] += sink - bend;
    }
  }
  if (reverse) settleReverse(a, balanceJoint, t, cam.getCameraMode() === '2k' ? hit : undefined, two);
  // Retain the actual gripping hand. Let each arm return to its own side
  // as the fingers leave the rim and the feet settle under the hips.
  if (!taking && a.illustrated && exchangeFinishArms(a, p) && !source.ultimate && !source.oop &&
      !source.dunkPoster && source.dunkClip === 'Dunk_Tomahawk' &&
      source.players[p.index].actionId === EWebAction.Dunk_Tomahawk && t < .21) {
    const mapped = rearReach(a, 1, joint, balanceJoint);
    a.front = mapped.front;
    a.rear = mapped.rear;
  }
  if (!taking) dunkDescent(a, old, t, floor, sole, balanceJoint, hit!, cam.project(p.x, p.y).x, joint);
  if (a.illustrated && p.actionId === EWebAction.Dunk_AlleyOop && !source.ultimate)
    lobTuck(a, !taking && cam.getCameraMode() === '2k' ? hit : undefined, joint);
  // Reuse the compositing canvases without overwriting the held landing pose.
  const layer = m.finishLayer ??= { ...m, pose: undefined, contact: undefined };
  a.sprite = layer.pose?.sprite;
  layer.pose = a;
  layer.wristMoved = true;
  return layer;
}

// Vanishing Act leaves the celebration height at its apex after the score,
// even though the jump clock is already clear. finishContact owns the rim
// release, so blend into a grounded pose instead of starting a second jump.
function landingActor(p: PlayerState, s: MatchState): PlayerState {
  return p.id === 'ji_yeon_park' && s.phase === PlayPhase.Inbound &&
    p.actionId === EWebAction.UltimateExec && p.pose === 'Celebrate_Score' &&
    !p.air && p.z > 0 ? { ...p, z: 0 } : p;
}

// The floor and depth passes use the very same drawing, including the live wrist.
const prepared = new WeakMap<PlayerState, Motion>();
// A held body drawing can serve several wrist positions during Mina's whip.
const whipLayers = new WeakMap<Pose, Motion>();

// Ease back into a bent guard after a contact pose releases the arms.
const guardContact = new WeakMap<CourtCamera, Map<number, { id: string; time: number }>>();

function softenGuard(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion) {
  const a = m.pose;
  if (cam.getCameraMode() !== '2k' || !a?.illustrated || p.index === s.owner) return m;
  const id = p.actionId;
  if (id === EWebAction.Swipe || id === EWebAction.Block || id === EWebAction.BoxOut) {
    let contacts = guardContact.get(cam);
    if (!contacts) guardContact.set(cam, contacts = new Map());
    contacts.set(p.index, { id: p.id, time: s.live });
    return m;
  }
  const stunned = id === EWebAction.Stun && a.action === 'stun';
  const recovering = id === EWebAction.DefenderRecover;
  if (a.action !== 'guard' && !stunned && !(recovering && (a.action === 'run' || a.action === 'idle'))) return m;
  if (p.air || p.down || (p.stun && !stunned) || a.grip ||
      (a.special && !stunned && !recovering && id !== EWebAction.DefenderBite)) return m;
  const wide = Math.min(-a.front[2], a.rear[2]);
  if (wide <= 21) return m;
  const last = guardContact.get(cam)?.get(p.index);
  const release = last?.id === p.id && s.live >= last.time ? ease((s.live - last.time) / .105) : 1;
  const spread = ease((wide - 21) / 13) * release;
  const pose = { ...a, density: 0 };
  for (const sign of [-1, 1] as const) {
    const key = sign === 1 ? 'rear' : 'front';
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    // A spread copy alone discards the live stance cue just when the
    // hands open to contain. Keep the same court-side read in either view.
    const arm: Arm = Object.assign([...a[key]] as Arm, a[key]);
    const dx = arm[2] - sx;
    const w = spread * ease((Math.abs(dx) - 14) / 13);
    const phase = Math.sin(s.live * 6 + p.index * 2) * sign;
    arm[2] -= dx * w * (.19 + .026 * phase);
    arm[3] -= w * (1.2 + 2.2 * phase);
    const ex = (sx + arm[2]) * .5 - (arm[3] - sy) * sign * .28;
    const ey = (sy + arm[3]) * .5 + (arm[2] - sx) * sign * .28;
    arm[0] += w * (ex - arm[0]);
    arm[1] += w * (ey - arm[1]);
    balanceJoint(arm, sx, sy, arm[2], arm[3], 18);
    pose[key] = arm;
  }
  return { ...m, pose, wristMoved: true };
}

interface BlockReach {
  id: string;
  serial: number;
  time: number;
  dir: number;
  view: Pose['view'];
  high: number;
  pinned: boolean;
}
const blockReaches = new WeakMap<CourtCamera, Map<number, BlockReach>>();

// After the shot resolves, changing camera-facing drawings can swap the
// raised arm. Hold its screen side until the player starts to land.
function recoverBlock(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion) {
  const a = m.pose;
  if (cam.getCameraMode() !== '2k' || a?.action !== 'block' || p.actionId !== EWebAction.Block ||
      p.index === s.owner || !p.z || a.grip || s.blocked) return m;
  let reaches = blockReaches.get(cam);
  if (!reaches) blockReaches.set(cam, reaches = new Map());
  const last = reaches.get(p.index);
  const delta = a.front[3] - a.rear[3];
  const side = Math.sign(delta) * a.dir;
  const pinned = !!last && last.id === p.id && last.serial === p.actionSerial &&
    s.live >= last.time && s.live - last.time < .085 && last.high !== 0 && Math.abs(delta) > 6 &&
    (last.pinned || last.dir !== a.dir || last.view !== a.view) &&
    (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Inbound);
  const high = pinned ? last.high : Math.abs(delta) > 18 ? side : 0;
  reaches.set(p.index, { id: p.id, serial: p.actionSerial, time: s.live, dir: a.dir, view: a.view, high, pinned });
  const blend = ease((p.z - .45) / .41);
  if (!pinned || high === side || !blend) return m;
  const pose = { ...a, density: 0 };
  for (const sign of [-1, 1] as const) {
    const key = sign < 0 ? 'front' : 'rear';
    const arm: Arm = [...(sign < 0 ? a.rear : a.front)];
    const [sx, sy] = joint(a, sign * 8.6, -22);
    const [ox, oy] = joint(a, -sign * 8.6, -22);
    arm[0] = sx + ox - arm[0];
    arm[2] = sx + ox - arm[2];
    arm[1] += sy - oy;
    arm[3] += sy - oy;
    arm[5] = -arm[5];
    for (const i of [0, 1, 2, 3, 5] as const) arm[i] = a[key][i] + (arm[i] - a[key][i]) * blend;
    pose[key] = arm;
  }
  return { ...m, pose, wristMoved: true };
}

// Carry the painted guide hand through the end of the rebound transfer.
const boardExit = new WeakMap<CourtCamera, {
  id:string; index:number; serial:number; time:number; mode:string; dir:number;
  front:Arm; rear:Arm; x:number; y:number; free:boolean; idle:boolean;
}>();

function boardCarry(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose) {
  if (s.phase !== PlayPhase.Carry || p.pose !== 'Rebound_Catch' || p.air || p.z || s.ultimate ||
      s.blocked || s.oop || p.down || p.stun || a.ballX == null || a.ballY == null) return;
  const old = boardExit.get(cam), mode = cam.getCameraMode();
  const prior = old && old.index === p.index && old.id === p.id && old.mode === mode &&
    old.dir === a.dir && s.live >= old.time && s.live-old.time < .075 ? old : undefined;
  const idle = p.actionId === EWebAction.Idle && a.action === 'dribble' && p.actionAge < .14;
  if (a.view === 'front' && (idle || a.action === 'rebound')) {
    const free = idle ? !!prior?.free && ((p.actionSerial-prior.serial)&65535) === (prior.idle?0:1)
      : !!a.transfer && a.front[2] < 0 && a.ballX > 20;
    const front:Arm = [...a.front];
    if (idle && prior && free) {
      blendArm(prior.front,front,Math.min(1,(s.live-prior.time)*12));
      balanceJoint(front,...joint(a,-8.6,-22),front[2],front[3],18);
    }
    boardExit.set(cam,{id:p.id,index:p.index,mode,dir:a.dir,serial:p.actionSerial,time:s.live,
      front,rear:[...a.rear],x:a.ballX,y:a.ballY,free,idle});
    if (idle && prior && free) return {...a,front,transfer:true,outletArms:true};
  }
  // The first dribble can start halfway through a cycle while the ball is still at the hip.
  // Sparse playback can skip the windup and use this socket as the release point.
  if (!prior?.idle || s.live-prior.time > .04 || p.actionId !== EWebAction.Dribble || a.action !== 'dribble' || !a.transfer ||
      ((p.actionSerial-prior.serial)&65535) !== 1 || p.actionPhase < .48 || p.actionPhase > .56 ||
      prior.y < -44 || a.ballY > prior.y-9 || s.ballZ > 1.1) return;
  const x = prior.x, y = prior.y-3;
  const front:Arm = [...prior.front], rear:Arm = [...prior.rear];
  rear[3] -= 3;
  balanceJoint(rear,...joint(a,8.6,-22),rear[2],rear[3],18);
  balanceJoint(front,...joint(a,-8.6,-22),front[2],front[3],18);
  const pose = {...a,front,rear,ballX:x,ballY:y};
  bindGrip(cam,p,pose,[x,y]);
  return pose;
}

interface DunkExit {
  mode: string;
  time: number;
  index: number;
  dx: number;
  dy: number;
  pose: Pose;
  ballX: number;
  ballY: number;
  serial?: number;
  thief?: number;
  captured?: {time:number; pose:Pose};
  landing?: {time:number; pose:Pose};
}
const interruptedDunks = new WeakMap<CourtCamera, DunkExit>();
const aerialContests = new WeakMap<CourtCamera, {index:number; time:number; pose:Pose}>();

function prepare(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  p = postReaction(cam, p, s, p.index === s.owner && attached(s));
  const base = composePlayer(cam, p, s, timeS);
  const arms = base.pose && finishArms(cam, p, s, base.pose, joint, balanceJoint);
  return arms ? {...base, pose:arms, wristMoved:true, contact:undefined} : base;
}

function composePlayer(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  p = swatActor(cam, p, s);
  const result = prepareCarrier(cam,p,s,timeS);
  const fall = result.pose && blockedFall(cam, p, s, result.pose, joint, balancePose);
  if (fall) return {...result, pose:fall, wristMoved:true, contact:undefined};
  if (result.pose?.illustrated && (s.stop || s.blocked)) finishAirChain(cam, p, s, result.pose, joint);
  const exit = result.pose && threatExit(cam,s,p,result.pose,balancePose);
  if (exit) return {...result, pose:exit, wristMoved:true};
  const settled = result.pose && settleJab(cam, p, s, result.pose);
  if (settled) return {...result, pose:settled, wristMoved:true, contact:undefined};
  const pivot = p.id === 'val_kovacs' && result.pose && inboundPivot(cam, p, s, result.pose, sole, stepFloor);
  if (pivot) return {...result, pose:pivot};
  const carried = result.pose && carryThroughTurn(cam, p, s, result.pose, joint, balanceJoint);
  const exchanged = result.pose && dribbleHands(cam, p, s, result.pose, carried);
  const delivery = result.pose && receiveFlow(cam,p,s,exchanged ?? result.pose,joint);
  const receipt = result.pose && meetPass(cam, p, s, delivery ?? exchanged ?? result.pose, joint, balanceJoint, result.pose);
  const support = result.pose && receiveBase(cam, p, s, receipt ?? delivery ?? exchanged ?? result.pose, sole, stepFloor);
  const ready = result.pose && attackLoad(cam, p, s, support ?? receipt ?? delivery ?? exchanged ?? result.pose, joint, balanceJoint);
  if (ready) return {...result, pose:ready, wristMoved:true, contact:undefined};
  if (support) return {...result, pose:support, wristMoved:true, contact:undefined};
  if (receipt) return {...result, pose:receipt, wristMoved:true, contact:undefined};
  if (delivery) return {...result, pose:delivery, wristMoved:true, contact:undefined};
  return exchanged ? {...result, pose:exchanged, wristMoved:true, contact:undefined} : result;
}

function prepareCarrier(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const m = prepareBody(cam,p,s,timeS);
  const overhead = m.pose && overheadPass(cam,p,s,m.pose,joint,balanceJoint);
  if (overhead) return { ...m, pose:overhead, contact:undefined, wristMoved:true };
  const descent = m.pose && blockedDescent(cam, p, s, m.pose);
  if (descent) return { ...m, pose:descent, contact:undefined, wristMoved:true };
  const swat = m.pose && ordinarySwat(cam, p, s, m.pose, ballPoint);
  if (swat) return { ...m, pose:swat, contact:undefined, wristMoved:true };
  const drive = m.pose && !s.stop && driveBounce(cam,p,s,m.pose,joint,balanceJoint);
  return drive ? {...m, pose:drive, wristMoved:true} : m;
}

function prepareBody(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const stop = s.stop;
  if (stop && (p.index === stop.actor || p.index === stop.receiver ||
      (p.index === stop.victim && stop.kind !== 'dive'))) {
    // The contact track owns these limbs until recovery, even through a
    // change of owner, a crowded catch, or a held 15 Hz body drawing.
    const m = animate(cam, p, s, timeS);
    const a = m.pose!;
    const pose = stopVictim(cam, s, p, a, joint, balanceJoint) ??
      noFlyZone(cam, s, p, a, joint, balanceJoint);
    if (pose) return { ...m, pose, contact: undefined, wristMoved: true };
    return m;
  }
  const m = prepareCore(cam,p,s,timeS), a = m.pose;
  if (!a) return m;
  const reaching = interceptHands(a, cam, p, s);
  if (reaching) return { ...m, pose: { ...a, rear: reaching, density: 0 }, wristMoved: true };
  if (p.index === s.owner && settleSpin(a, cam, p, s, balanceJoint)) m.wristMoved = true;
  blendReceiptGrip(cam, p, s, a, m);
  const pickupPose = runningPickup(cam,p,s,m,joint,balanceJoint);
  if (pickupPose) return {...m, pose:pickupPose, wristMoved:true};
  if (p.index === s.owner && m.pose) {
    const pose = lowerCatch(cam,p,s,m.pose) ?? boardCarry(cam,p,s,a);
    if (pose) return {...m, pose, wristMoved:true};
  }
  const owner = s.players[s.owner], mode = cam.getCameraMode();
  if (s.phase === PlayPhase.Dunk) {
    if (p.actionId === EWebAction.Contest && p.ultName === 'Hijack' && p.actionPartner === s.owner)
      aerialContests.set(cam, { index:p.index, time:s.live, pose:a });
    if (p.index === s.owner) {
      if (p.z > .22 && a.action === 'dunk' && a.ballX != null && a.ballY != null) {
        const foot = cam.project(p.x,p.y,0);
        interruptedDunks.set(cam, { mode, time:s.live, index:p.index, dx:a.x-foot.x, dy:a.y-foot.y, pose:a,
          ballX:a.x+a.dir*a.scale*(1+.6*a.squish)*a.ballX, ballY:a.y+a.scale*(1-a.squish)*a.ballY });
      } else interruptedDunks.delete(cam);
    }
    return m;
  }
  const v = interruptedDunks.get(cam);
  if (!v) return m;
  const dt = s.live-v.time, t = (owner?.actionAge ?? 0)+1/60;
  if (v.mode !== mode || s.phase !== PlayPhase.Carry || owner?.actionId !== EWebAction.UltimateExec ||
      owner.ultName !== 'Hijack' || owner.actionPartner !== v.index || owner.index === v.index ||
      !(owner.actionFlags & WebActionFlags.ContactActive) || !(owner.actionFlags & WebActionFlags.Ultimate) ||
      dt < 0 || dt > .82 || Math.abs(dt-t) > .058 || t > .75 || owner.down || owner.stun ||
      (v.serial !== undefined && (v.serial !== owner.actionSerial || v.thief !== owner.index))) {
    interruptedDunks.delete(cam);
    return m;
  }
  v.serial = owner.actionSerial;
  v.thief = owner.index;
  const repeat = p.index === owner.index ? v.captured : p.index === v.index ? v.landing : undefined;
  if (repeat?.time === s.live && repeat.pose.serial === a.serial) {
    const b = repeat.pose;
    if (p.index === owner.index && b.ballX != null && b.ballY != null) bindGrip(cam,p,b,[b.ballX,b.ballY]);
    return {...m,pose:b,wristMoved:true,contact:p.index === v.index ? undefined : m.contact};
  }
  const old = v.pose;
  const blend = (x:number,y:number,u:number) => x+(y-x)*u;
  // Keep the airborne silhouette over the moving floor projection while the sim resets altitude.
  if (p.index === v.index && v.landing && t > .265 && a.action === 'guard' && a.curls) {
    const b = {...a,sprite:v.landing.pose.sprite,density:0};
    v.landing = {time:s.live,pose:b};
    return {...m,pose:b,contact:undefined};
  }
  if (t > .265) return m;
  if (p.index === v.index && a.dir === old.dir && !p.z && !p.down && !p.stun && p.actionId <= EWebAction.Sprint) {
    const w = ease(t/.26), foot = cam.project(p.x,p.y,0), b:Pose = {...a,sprite:v.landing?.pose.sprite ?? old.sprite,density:0};
    b.x = blend(foot.x+v.dx,a.x,w);
    b.y = blend(foot.y+v.dy,a.y,Math.pow(t/.267,1.34));
    for (const key of ['lean','twist','hip','squish','tilt','scale'] as const) b[key]=blend(old[key],a[key],w);
    for (const key of ['front','rear'] as const) {
      b[key]=[...a[key]];
      for (const i of [0,1,2,3,5] as const) b[key][i]=blend(old[key][i],a[key][i],w);
    }
    for (const key of ['left','right'] as const) {
      b[key]=[...a[key]];
      for (const i of [0,1,2,3,4] as const) b[key][i]=blend(old[key][i],a[key][i],w);
    }
    v.landing = {time:s.live, pose:b};
    return {...m,pose:b,wristMoved:true,contact:undefined};
  }
  if (p.index !== s.owner || a.ballX == null || a.ballY == null || t >= .17) return m;
  // Pull the displaced ball into the new owner's normal socket. Keep the reach finite.
  const sx = a.dir*a.scale*(1+.6*a.squish), sy = a.scale*(1-a.squish);
  const x0 = (v.ballX-a.x)/sx, y0 = (v.ballY-a.y)/sy;
  const saved = aerialContests.get(cam);
  const low = saved?.index === p.index && saved.time === v.time && saved.pose.dir === a.dir && saved.pose.rear[3] > -65;
  const u = clamp(t/(low ? .12 : .17)), w = low ? u : 1-(1-u)**2;
  if (u >= 1) return m;
  const b = {...a,density:0,ballX:blend(x0,a.ballX,w),ballY:blend(y0,a.ballY,u)};
  const arm:Arm = [...a.rear], [x,y] = joint(a,8.6,-22);
  const tx = b.ballX+a.rear[2]-a.ballX, ty = b.ballY+a.rear[3]-a.ballY;
  const k = Math.min(1,33/Math.max(.01,Math.hypot(tx-x,ty-y)));
  arm[2] = x+k*(tx-x);
  arm[3] = y+k*(ty-y);
  arm[0] += (arm[2]-a.rear[2])*.5;
  arm[1] += (arm[3]-a.rear[3])*.5;
  if (saved?.index === p.index && saved.time === v.time && saved.pose.dir === a.dir) {
    if (low) {
      const weight = .11 * Math.sin(Math.PI*u);
      for (const i of [0,1,2,3] as const) arm[i]=blend(a.rear[i],arm[i],weight);
    }
    const q=ease(t/.076);
    for (const i of [0,1,2,3,5] as const) arm[i]=blend(saved.pose.rear[i],arm[i],q);
  }
  arm[0] += 10*Math.sin(Math.PI*u);
  arm[1] += 7*Math.sin(Math.PI*u);
  balanceJoint(arm,x,y,arm[2],arm[3],16.5);
  b.rear = arm;
  v.captured = {time:s.live, pose:b};
  bindGrip(cam,p,b,[b.ballX,b.ballY]);
  return {...m,pose:b,wristMoved:true};
}

function prepareCore(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const m = softenGuard(cam, p, s, prepareThrowLift(cam, p, s, timeS));
  if (p.actionId === EWebAction.Block) return recoverBlock(cam, p, s, m);
  const a = m.pose, t = p.actionPhase;
  if (a?.view !== 'side' || p.pose !== 'OB_Pass_Baseball' || p.actionId !== EWebAction.PassChest ||
      s.phase !== PlayPhase.Carry || s.owner !== p.index || p.down || p.stun ||
      s.blocked || s.ultimate || s.oop || t > .11) return m;
  const target = s.players[p.actionPartner];
  if (!target) return m;
  const dx = target.x - p.x, dy = target.y - p.y;
  const offset = ((s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY) * a.dir;
  if (viewMotion(cam, dx, dy).depth >= -.43 * Math.hypot(dx, dy) ||
      offset < .2 || a.rear[2] < a.front[2]) return m;
  const [sx, sy] = joint(a, 8.6, -22);
  if (a.rear[3] > sy + 4) return m;
  // On a high one-handed gather aimed away, the free hand stays by
  // the hip until the back view takes over. Keep the throwing grip fixed.
  const f = clamp(t / .133);
  const rear: Arm = [sx - 15 - 3 * f, sy + 8 - 9 * f, sx - 29 + 10 * f, sy + 20 - 16 * f, 'open', .1 - 2.1 * f];
  const front: Arm = [...a.front];
  front[0] += clamp((t - .033) / .067) * (sx - 3 - front[0]);
  return { ...m, pose: { ...a, rear, front, density: 0 }, wristMoved: true };
}

function prepareThrowLift(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const m = prepareContact(cam, p, s, timeS);
  // The release can skip the lift between windup and flight. Ease the
  // elbow after contact has placed the hand, leaving both wrists fixed.
  const a = m.pose, t = p.actionPhase, held = s.phase === PlayPhase.Carry;
  if (!a || p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Baseball' ||
      p.index !== s.owner || (!held && s.phase !== PlayPhase.Pass) || s.ultimate ||
      s.oop || s.blocked || p.down || p.stun || t > .32 || s.message === 'PASS TIP' ||
      s.paused || s.freeze) return m;
  const target = s.players[p.actionPartner];
  if (!target) return m;
  if (held) {
    if (t < .046 || (a.view !== 'back' && a.view !== 'side')) return m;
    if (a.view === 'side') {
      const dx = target.x - p.x, dy = target.y - p.y;
      if (facing(cam, p).depth > -.23 || viewMotion(cam, dx, dy).depth > -.43 * Math.hypot(dx, dy)) return m;
    }
  } else if (a.view !== 'back' || (s.playElapsed ?? 0) > .07) return m;
  const [sx, sy] = joint(a, 8.6, -22), [ex, ey, wx, wy] = a.rear;
  if (wx < sx + (held ? 3 : -6) || wy > sy + 4 || (held ? ey - sy < 6 : ey - sy > -5)) return m;
  const weight = clamp(held ? (t - .04) / .06 : (.30 - t) / .067);
  const x = ex + weight * (sx + (held ? 9.2 : 10.2) - ex);
  const y = ey + weight * (sy + (held ? 3.4 : 1.1) - ey);
  const reach = 17 / Math.max(17, Math.hypot(x - wx, y - wy));
  const rear: Arm = [...a.rear];
  rear[0] = wx + reach * (x - wx);
  rear[1] = wy + reach * (y - wy);
  return { ...m, pose: { ...a, rear, density: 0 }, wristMoved: true };
}

function prepareContact(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  if (p.id === 'mina_takahashi') trackInboundReturn(cam, p, s);
  if (p.id === 'amara_okafor') trackAmaraOffer(cam, p, s);
  const repeat = watchStripExit(cam, p, s) || repeatDrop(cam, p, s) ||
    repeatedSwatExit(cam, p, s) || repeatMovingDribble(cam, p, s);
  if (repeat) return repeat;
  const result = prepareSignal(cam, p, s, timeS);
  const contact = aerialSecure(cam, p, s, result, joint, balanceJoint) ||
    pokeRecovery(cam, p, s, result, joint, balanceJoint) ||
    crossReceive(cam, p, s, result, joint, balanceJoint) || cutOffer(result, p, s, cam, joint);
  if (contact) return contact;
  const liftedChest = carryToChest(cam, p, s, result, joint, balanceJoint);
  if (liftedChest) return p.actionId === EWebAction.PassChest
    ? movingDribble(cam, p, s, liftedChest, joint, balanceJoint) ?? liftedChest : liftedChest;
  const meet = shortTarget(cam, p, s, result, joint, balanceJoint) ||
    movingCatch(cam, p, s, result, joint, balanceJoint);
  if (meet) return meet;
  const low = lowBounce(cam, p, s, result, joint, balanceJoint);
  // Keep tracking lowBounce, but don't overwrite the side-on reach.
  if (low && !(result.pose?.view === 'side' && cam.getCameraMode() === 'sideline' && bounceArrival(cam, p, s))) return low;
  const strip = stripMotion(cam, p, s, result, joint, balanceJoint) ||
    stripExit(cam, p, s, result, isDelivery, joint, balanceJoint);
  if (strip) return strip;
  const moves = illustratedMotion(p.id);
  const jumper = moves.catchShot && catchShot(cam, p, s, result, joint, balanceJoint);
  if (jumper) return jumper;
  if (moves.postBounce) {
    const shield = p.id === 'amara_okafor' && shieldTurn(cam, p, s, result, joint, balanceJoint);
    const exit = p.id === 'amara_okafor' && postDribble(cam, p, s, result, joint, balanceJoint);
    const bounce = postBounce(cam, p, s, result, joint, balanceJoint);
    if (shield) return shield;
    if (exit) return exit;
    if (bounce) return bounce;
  }
  const move = movingDribble(cam, p, s, result, joint, balanceJoint);
  const swatOut = swatExit(cam, p, s, move ?? result, joint, balanceJoint);
  if (s.phase === PlayPhase.Carry && p.index === s.owner) runningThrow(cam, p, s, (swatOut ?? move ?? result).pose);
  if (swatOut) return swatOut;
  const drive = catchDrive(cam, p, s, move ?? result);
  if (drive) return drive;
  if (move) return move;
  if (p.id === 'amara_okafor') {
    const plant = amaraPlant(cam, p, s, result.pose, sole);
    return plant?.pose ? { ...result, pose: plant.pose, euro: plant } : result;
  }
  if (p.id !== 'tala_dizon') return result;
  const plant = anchorCall(cam, p, s, result.pose, sole, footDirection);
  return plant?.pose ? { ...result, pose: plant.pose, euro: plant, wristMoved: false } : result;
}

function prepareSignal(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const held = heldInbound(cam, p, s);
  if (held) return held;
  const base = receiptStance(prepareAction(cam, p, s, timeS), cam, p, s, sole);
  const inbound = inboundTarget(cam, p, s, base, joint, balanceJoint, reachBall, balancePose);
  if (inbound) return inbound;
  const delivery = postPass(cam, s, p, base, joint, balanceJoint);
  if (delivery) return delivery;
  const motion = motions.get(p.index)!;
  const offered = amaraOffer(cam,p,s,base.pose,joint,balanceJoint);
  if (offered) return { ...base, ...offered };
  const mina = minaCatch(cam, p, s, base.pose, joint, balanceJoint);
  if (mina) return { ...base, ...mina };
  const reach = valReach(cam,p,s,base.pose,joint,balanceJoint);
  if (reach) return { ...base, ...reach };
  const lift = gatherLift(base.pose, base.tick, poseHz, cam, p, s, joint, balanceJoint);
  trackTom(cam, p, s, s.phase === PlayPhase.Dunk ? facing(cam, p).dir : 0, lift?.pose ?? base.pose);
  const outlet = groundedOutlet(lift?.pose ?? base.pose, cam, p, s, joint, balanceJoint, !!lift);
  const returned = landingTurn(base, outlet || undefined, cam, p, s, footDirection, joint, balanceJoint, sole);
  if (returned) return returned;
  const receipt = jumpReceipt(cam, p, s, lift || outlet ? undefined : base, joint, balanceJoint);
  if (receipt) return receipt;
  if (lift) return { ...base, ...lift };
  if (outlet) return { ...base, ...outlet };
  if (p.id === 'dani_reyes' && base.pose) {
    const arms = betweenArms(cam, p, s, base.pose, joint);
    if (arms) return { ...base, ...arms };
  }
  const rebound = reboundOutlet(base.pose, base.tick, cam, p, s, joint, balanceJoint);
  if (rebound) return { ...base, ...rebound };
  const airborne = base.pose && airborneOutlet(base.pose, cam, p, s, joint, balanceJoint, balancePose);
  if (airborne) return { ...base, pose: airborne.pose, wristMoved: airborne.moved, contact: airborne.contact };
  if (p.id === 'mina_takahashi') {
    const planted = returnSupport(cam, p, s, base === motion && !motion.euro && !motion.call ? base.pose : undefined, sole);
    if (planted?.pose) return { ...base, pose:planted.pose, euro:planted, wristMoved:false };
  }
  if (base === motion && base.pose?.stagger && !motion.euro && !motion.call) {
    const plant = staggerPlant(base.pose, cam, p, s, sole);
    if (plant?.pose) return { ...base, pose: plant.pose, euro: plant, wristMoved: false };
  }
  if (motion.pose?.stunExit) {
    const pose = heldStunExit(cam, p, s, motion.pose, base !== motion);
    if (pose) return { ...base, pose };
  }
  if (motion.euro || p.actionId === EWebAction.EuroStep) {
    const pose = euroPlant(motion, cam, p, s, base === motion ? base.pose : undefined, sole);
    if (pose) {
      motion.call = undefined;
      return { ...base, pose, contact: undefined, wristMoved: false };
    }
  }
  if (!motion.call && !motion.callApproach && p.actionId !== EWebAction.CallForBall &&
      !(p.id === 'tala_dizon' && p.actionId === EWebAction.Walk)) return base;
  // A higher-priority action overlay cancels the offer and keeps its own grip.
  const target = callTarget(motion, cam, p, s, base === motion ? base.pose : undefined, joint);
  return target ? { ...base, pose: target, contact: undefined, wristMoved: false } : base;
}

function prepareAction(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const base = prepareBase(cam, p, s, timeS);
  const scoring = scoreLanding(cam, p, s, base.pose, sole, joint) || scoreReach(cam, p, s, base.pose, joint);
  if (scoring) return { ...base, pose: scoring };
  const orbital = orbitalSupport(cam, p, s, base.pose, sole);
  if (orbital) return { ...base, pose:orbital.pose, contact:orbital.contact };
  const support = (p.id === 'val_kovacs' && scoreStep(cam, p, s, base.pose, sole)) ||
    postSupport(cam, p, s, base.pose, sole);
  if (support) return { ...base, pose: support };
  const swat = swatLanding(cam, p, s, base.pose, base.blockLanded) || lateralSeat(cam, p, s, base.pose);
  if (swat) return { ...base, ...swat, wristMoved: true };
  const cut = returnCut(cam, p, s, base.pose);
  const stride = returnRun(cam, p, s, base, cut ?? base.pose);
  if (stride) return { ...base, pose: stride, wristMoved: false };
  if (cut) return { ...base, pose: cut };
  const catchLayer = (base.pose && (receiveBehind(cam, s, p, base.pose, joint, balanceJoint, sole) ||
    jumpPassRecovery(cam, s, p, base.pose, joint, balanceJoint))) ||
    returnToSet(cam, p, s, base.pose, joint, balanceJoint);
  if (catchLayer) return { ...base, ...catchLayer };
  const swipe = base.pose && swipeLayer(cam, s, p, base.pose, joint, balanceJoint);
  const recoveryTurn = daniTurn(cam, p, s, base.pose, swipe || undefined, joint, balanceJoint);
  const bounce = firstBounce(cam, p, s, recoveryTurn?.pose ?? swipe?.pose ?? base.pose, joint, balanceJoint);
  const recoveryLayer = bounce || recoveryTurn || swipe;
  if (recoveryLayer) return { ...base, ...recoveryLayer };
  const tip = base.pose && tipDeflect(cam, s, p, base.pose, joint, balanceJoint);
  if (tip) return { ...base, pose: tip, wristMoved: true, contact: undefined };
  const follow = s.phase === PlayPhase.Pass ? runningThrow(cam, p, s, base.pose) : undefined;
  const lowered = follow ?? (base.pose && lowerBounce(cam, p, s, base.pose));
  const lifted = lowered ?? (base.pose && (followGather(cam, p, s, base.pose, joint, balanceJoint)
    ?? followBounce(cam, p, s, base.pose, joint, balanceJoint)
    ?? liftPocket(cam, p, s, base.pose, isDelivery, joint, balanceJoint)));
  if (lifted && (lowered || p.pose === 'OB_Pass_Whip' || p.actionId === EWebAction.PassBounce) && base.pose) {
    const layer: Motion = whipLayers.get(base.pose) ?? { ...base, contact: undefined, pose: undefined };
    whipLayers.set(base.pose, layer);
    lifted.sprite = layer.pose?.sprite;
    lifted.density = layer.pose?.density ?? 0;
    lifted.uniform = layer.pose?.uniform;
    layer.pose = lifted;
    layer.wristMoved = true;
    return layer;
  }
  if (lifted) return { ...base, pose: lifted, wristMoved: true, contact: undefined };
  const turn = base.pose && posterTurn(base, base.pose, p, s, joint, sole, balanceJoint);
  if (turn) return { ...base, pose: turn, wristMoved: true };
  if (base.pose && p.id === 'camille_laurent') deflectionPose(cam, p, s, base.pose, joint);
  const recovery = base.pose && lowRecoveryPose(cam, p, s, base.pose, joint);
  if (recovery) {
    balancePose(recovery, p, true);
    return { ...base, pose: recovery, wristMoved: true };
  }
  const motion = motions.get(p.index)!;
  if (motion.escape?.cam !== cam) motion.escape = undefined;
  const brace = pressureCarry(cam, p, s, base.pose, sole, balancePose, footDirection);
  if (brace) return { ...base, pose: brace, wristMoved: true, contact: undefined };
  if (!motion.escape && p.actionId !== EWebAction.PostBackDown) return base;
  const escape = motion.escape ??= { cam, apply: postEscape(), layer: undefined };
  const edit = escape.apply(p, s, base.pose!, cam);
  if (!edit) return base;
  // Keep the 15 Hz drawing and its cached torso independent of the live overlay.
  const pose = { ...edit.pose, density: 0, sprite: escape.layer?.pose?.sprite };
  if (edit.grip) bindGrip(cam, p, pose, edit.grip);
  return escape.layer = { ...base, escape: undefined, pose, contact: undefined, wristMoved: true };
}

// A catch can end while the ball is still high enough to skip catchDrive.
// Carry the last visible grip into the descending part of the first bounce.
const highCatch = new WeakMap<CourtCamera, {
  id:string; slot:number; serial:number; live:number; dir:number; view:Pose['view'];
  mode:string; x:number; y:number; front:Arm; rear:Arm; started?:boolean; running:boolean;
}>();
function lowerCatch(cam:CourtCamera, p:PlayerState, s:MatchState, a:Pose) {
  const h = highCatch.get(cam), mode = cam.getCameraMode();
  if (s.paused || s.freeze) return;
  if (s.phase !== PlayPhase.Carry || !a.illustrated || s.ultimate || s.oop || s.blocked ||
      p.air || p.stun || p.down || p.hold || p.crossAge || a.ballX === undefined || a.ballY === undefined) {
    highCatch.delete(cam);
    return;
  }
  // A far-side catch can project across the body as the first bounce starts.
  const lateral = (s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY;
  const across = a.dir === 1 && lateral < -.26;
  const speed = Math.hypot(p.vx,p.vy);
  const running = a.dir === -1 && lateral < -.26 && speed >= 2;
  if (p.actionId === EWebAction.CatchBall && p.actionPartner >= 0 && p.actionPhase > .78 &&
      s.ballZ < .99 && a.ballX > 12 && speed < (across || running ? 3.4 : 2) &&
      ((mode === 'sideline' && a.view === 'side') || (mode === '2k' && a.view === 'back'))) {
    highCatch.set(cam, {running, id:p.id, slot:p.index, serial:p.actionSerial, live:s.live, dir:a.dir,
      view:a.view, mode, x:a.ballX, y:a.ballY, front:[...a.front], rear:[...a.rear]});
    return;
  }
  if (!h) return;
  const age = s.live - h.live;
  // Leave an existing hand transfer alone. Sparse profile playback skips the descent.
  const crossed = across && mode === '2k' && a.transfer && a.front[2] < 0 && a.ballX < -10;
  const profile = across && mode === 'sideline';
  const descending = h.running ? age < .05 && a.transfer && a.ballX > 0 && s.ballZ > .45
    : profile ? age < .05 && a.ballX > 0 && s.ballZ > .45
    : crossed ? s.ballZ > .45 : a.ballX > 0 && s.ballZ > .72;
  if (p.actionId !== EWebAction.Dribble || ((p.actionSerial-h.serial)&65535) !== 1 ||
      h.slot !== p.index || h.id !== p.id || h.dir !== a.dir || h.view !== a.view || h.mode !== mode ||
      age <= 0 || age >= .112 || p.actionPhase < .78 || (!h.started && (!descending || (h.running ? Math.max(a.ballX-h.x,a.ballY-h.y) : a.ballY-h.y) < 10))) {
    highCatch.delete(cam);
    return;
  }
  h.started = true;
  const w = 1 - ease(age/.112);
  const ballX = a.ballX + (h.x-a.ballX)*w, ballY = a.ballY + (h.y-a.ballY)*w;
  // The running release already has live wrists. Only the ball needs the missing descent.
  if (h.running) {
    const pose = {...a,ballX,ballY};
    bindGrip(cam,p,pose,[ballX,ballY]);
    return pose;
  }
  const pose:Pose = {...a, ballX, ballY, front:[...a.front], rear:[...a.rear]};
  for (const key of ['front','rear'] as const) {
    const arm = pose[key];
    for (const i of [0,1,2,3] as const) arm[i] += (h[key][i]-arm[i])*w;
  }
  bindGrip(cam,p,pose,[ballX,ballY]);
  return pose;
}

function prepareBase(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const m = animate(cam, p, s, timeS);
  const a = m.pose!;
  const carrying = s.owner === p.index && attached(s);
  const handDriven = carrying && s.phase === PlayPhase.Carry && a.ballHand && (a.postDepth || p.actionId === EWebAction.ShotGather || p.actionId === EWebAction.Fadeaway || isDelivery(p.actionId) || a.clip?.startsWith('TT_') || a.clip === 'HookShot' || finishTake(cam,s));
  offerReturn(cam, s, p, a);
  offerMina(cam, s, p, a, joint, balanceJoint);
  whipSeat(cam, s, p, a, joint, balanceJoint);
  offerLow(cam, p, s, a, joint, balanceJoint);
  const seat = putbackSeat(a, p, s, cam);
  if (seat && carrying) bindGrip(cam, p, a, seat);
  if (carrying && !handDriven && reachBall(cam, s, a, m.blend)) m.wristMoved = true;
  whipHands(cam, s, p, a, joint, balanceJoint);
  takeMina(cam, s, p, a, joint, balanceJoint);
  const relay = p.index !== s.owner && s.phase === PlayPhase.Dunk && reachRelay(cam, s, p, a);
  if (relay) m.wristMoved = true;
  if (a.action === 'block' && seatBlock(cam, p, s, a)) m.wristMoved = true;
  if (poseLob(cam,s,p,a)) m.wristMoved = true;
  if (looseBallRecovery(cam, s).hands(a, p)) m.wristMoved = true;
  if (!a.density || m.wristMoved) {
    const receiver = p.actionId === EWebAction.Dunk_AlleyOop && !s.ultimate && cam.getCameraMode() === 'sideline';
    const planting = receiver && (s.playElapsed ?? 0) > (s.dunkTakeoff ?? 0) - 2 / poseHz;
    balancePose(a, p, relay || (a.action === 'dunk' && !planting), receiver || broadcastPutback(cam, p, s));
  }
  if (a.hookDepth != null) rememberHook(cam, p, s, a);
  guideRelease(cam, p, s, a, joint);
  peel(cam,p,s,a);
  if (handDriven) {
    const take = a.grip && finishTake(cam, s);
    const pickup = take && pickupGrip(a, take, s.live, joint, balanceJoint,
      take.style === 'teardrop' && cam.getCameraMode() === 'sideline' ? finishPhase(p, s) : 0);
    if (pickup) {
      // Recompose only the moving arms over the held body and head.
      [a.ballX, a.ballY] = pickup;
      m.wristMoved = true;
    }
    bindGrip(cam, p, a, pickup ?? a.grip);
  }
  if (screenTurn(cam, s, p, a, joint, sole, balancePose)) m.wristMoved = true;
  looseBallRecovery(cam, s).remember(a, p);
  const retreat = threatRetreat(m, cam, s, p, a, balancePose);
  if (retreat) return { ...m, pose: retreat, wristMoved: true };
  // Resolve the stride once, after balancing the authored catch and dribble.
  // Both floor and player passes then see the same court-space contact.
  retreatStride(cam, p, s, a, m.runPhase, actorScale(p), sole);
  const pickup = pumpStep(m, cam, s, p, a) ?? screenJumper(m, cam, s, p, a, balanceJoint);
  if (pickup) {
    const layer = m.finishLayer ??= { ...m, pose: undefined, contact: undefined };
    if (p.actionId === EWebAction.PumpFake && p.actionPhase >= .9 && pickup.shotPocket)
      a.pumpSeat = pickup.shotPocket[1];
    pickup.sprite = layer.pose?.sprite;
    layer.pose = pickup;
    layer.wristMoved = true;
    return layer;
  }
  const resolved = braceDunkLanding(cam, s, p, m, finishContact(cam, p, s, m), joint);
  missedDunkDrop(cam, p, s, resolved.pose!);
  const braced = valFumble(cam, p, s, resolved.pose, sole, balanceJoint);
  return braced ? { ...resolved, pose: braced, wristMoved: true } : resolved;
}

// A missed dunk can clear the jump before either shoe reaches the floor.
// Carry the painted height into the miss without changing loose-ball physics.
const missedDunk = new WeakMap<CourtCamera, { index:number; time:number; lift:number }>();
function missedDunkDrop(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (s.phase === PlayPhase.Dunk && s.owner === p.index) {
    const lift = (cam.project(p.x,p.y).y - a.y) / a.scale;
    missedDunk.set(cam, {index:p.index, time:s.live, lift});
    return;
  }
  const prev = missedDunk.get(cam);
  if (!prev || prev.index !== p.index) return;
  const age = s.live - prev.time;
  if (s.phase !== PlayPhase.Loose || p.pose !== 'Frustrated_Miss' || p.z > 0 ||
      age < 0 || age >= .16 || prev.lift <= 0) {
    missedDunk.delete(cam);
    return;
  }
  const u = age / .16;
  a.y = cam.project(p.x,p.y).y - prev.lift * a.scale * (1 - u*u);
  a.squish *= ease(u);
}

export interface FootPlant {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number;
}
const plants = new WeakMap<CourtCamera, FootPlant[]>();
export function takeFootPlants(cam: CourtCamera) {
  const pending = plants.get(cam);
  plants.delete(cam);
  return pending;
}

// The rear high-top shows its tread as the heel lifts. Its toe is eleven
// units below the ankle instead of five. Track the planted part of the shoe
// in the same local coordinates for dust, the cast and the contact shadow.
// The running clock keeps advancing when the defender looks back.
// Project the old hip spacing into the new facing until the next plant.
const backpedals = new WeakMap<Pose, { start:number; from:Pose }>();
function turnBackpedal(previous: Pose, a: Pose, live: number, dt: number) {
  if (a.view !== 'back' || previous.view !== 'back' ||
      a.action !== 'guard' || previous.action !== 'guard') return;
  const turn = previous.dir !== a.dir ? {start:live-dt,from:previous} : backpedals.get(previous);
  if (!turn || live < turn.start || live-turn.start >= .22) return;
  const u = ease((live-turn.start)/.14);
  const open = ease((live-turn.start)/.22);
  for (const key of ['left','right'] as const) {
    const leg = a[key], old = turn.from[key];
    const hip = (key === 'left' ? -1 : 1)*5.4*a.twist;
    // A swing sampled just before crossing already has a narrow base.
    // Limit the correction to the part of the stride outside the hips.
    const shift = Math.sign(hip)*Math.min(2*Math.abs(hip), Math.max(0, Math.sign(hip)*leg[2]-10))*(1-open);
    leg[2] -= shift;
    leg[0] = u*(leg[0]-.5*shift) - (1-u)*old[0];
    leg[1] = u*leg[1] + (1-u)*old[1];
    balanceJoint(leg,hip,a.hip+1,leg[2],leg[3],22);
  }
  carryOutletFeet(a,turn.from,a,u);
  backpedals.set(a,turn);
}

const trailingPlant = new WeakSet<Leg>();
const stepFloor = new WeakMap<Leg,number>();
function retainPlants(a: Pose, previous: Pose, offsetX: number, offsetY: number, keep: number,
  limitX: number, limitY: number, facingSign = 1, tolerance = 0) {
  for (const key of ['left', 'right'] as const) {
    const leg = a[key], now = sole(a, leg), prior = sole(previous, previous[key]);
    if (now.lift > 1 || prior.lift > 1) continue;
    const dx = keep * clamp(prior.x * facingSign + offsetX - now.x, -limitX, limitX);
    const dy = keep * clamp(prior.floor + offsetY - now.floor, -limitY, limitY);
    if (tolerance && Math.hypot(dx,dy) < tolerance) continue;
    leg[2] += dx;
    leg[0] += dx * .5;
    leg[1] += dy * .5;
    stepFloor.set(leg, (stepFloor.get(leg) ?? 0) + dy);
  }
}

function sole(a: Pose, leg: Leg) {
  const anchor = turnFeet.get(leg);
  if (anchor) return anchor;
  const [, , x, y, angle] = leg;
  const left = leg === a.left, back = a.view === 'back';
  const running = stepFloor.has(leg);
  const tread = back && !running && y < -12;
  const stagger = back && a.action === 'dribble' && !(a.shotPocket && a.modifier === 'pumpfake');
  // The projected stride replaces the fixed rear-view stance as speed rises.
  const drive = running && stagger ? stridePelvis(a)?.drive ?? 0 : 0;
  const floor = fumbleFloor(leg) ?? (stagger ? (left ? -1.6 : -5) * (1 - drive) : 0);
  const along = (left && !a.profile && (back || Math.abs(angle) < 0.25) ? -1 : 1) * (tread ? 0.8 : back ? 2 : 3.4);
  const drop = tread ? 11 : 5;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return adjustRearSole(a, leg, {
    x: x + along * cos - drop * sin, floor:floor+(stepFloor.get(leg)??0),
    lift: Math.max(0, floor - y - along * sin - drop * cos),
    width: tread ? 3.6 : back ? 6.2 : 7.5,
  });
}

function recordPlants(cam: CourtCamera, p: PlayerState, m: Motion, last: Pose, a: Pose) {
  if (m.time - m.plant < 0.105) return;
  const land = m.time - m.landed < 0.07;
  const cut = a.action !== last.action && (a.action === 'cross' || a.action === 'swipe' || a.action === 'gather');
  const speed = Math.hypot(p.vx, p.vy);
  if (!land && !cut && (speed < 1.9 || (a.action !== 'dribble' && !p.sprinting && speed < 4.8))) return;
  const right = cam.lens.matrixWorld.elements;
  for (const key of ['left', 'right'] as const) {
    const foot = sole(a, a[key]);
    if (foot.lift > 0.8 || (!land && !cut && sole(last, last[key]).lift <= 0.8)) continue;
    const dx = a.dir * foot.x * actorScale(p) * (1 + a.squish * 0.6) / 42;
    const root = cam.project(p.x, p.y);
    const near = cam.project(p.x - right[2] * 0.5, p.y + right[0] * 0.5);
    const depth = foot.floor * a.scale * (1 - a.squish) * 0.5 / Math.max(1, near.y - root.y);
    const pending = plants.get(cam) ?? [];
    pending.push({
      x: p.x + dx * right[0] - depth * right[2], y: p.y + dx * right[2] + depth * right[0],
      vx: p.vx, vy: p.vy,
      strength: land || cut ? 1 : clamp(speed / 6, 0.42, 1) * (a.action === 'dribble' ? 1 : 0.72),
    });
    plants.set(cam, pending);
    m.plant = m.time;
  }
}

// Project each joint along a high key light onto the court. One winding fill
// keeps the knees, shoulders and torso at the same opacity where they overlap.
function bodyShadow(c: Ctx, cam: CourtCamera, p: PlayerState, a: Pose) {
  const ground = cam.project(p.x, p.y), right = cam.lens.matrixWorld.elements;
  const size = actorScale(p), scale = ground.scale * size;
  // The score clears simulation height while the finisher is still dropping.
  const hit = cam.goalHits[p.team];
  const descending = p.z === 0 && ((hit?.dunk && hit.finish?.owner === p.index && hit.age < .42) ||
    missedDunk.get(cam)?.index === p.index);
  const height = descending
    ? Math.max(0, (ground.y - a.y) / Math.max(1, ground.y - cam.project(p.x, p.y, 1).y))
    : p.z + (a.clip === 'HookShot' ? hookLift(p.actionPhase) * size / 42 : 0);
  const dx = (a.x - cam.project(p.x, p.y, p.z).x) / a.scale;
  const across = a.dir * (1 + a.squish * 0.6);
  // The key sits behind and to camera right. Perspective fans the outer
  // shadows towards the wings while both soles stay on the court.
  const shadowX = arenaShadows ? 13/25 : -0.36 * right[0] - 0.93 * right[2];
  const shadowY = arenaShadows ? -10/25 : -0.36 * right[2] + 0.93 * right[0];
  function project(x: number, y: number): Point {
    const z = height - y * size * (1 - a.squish) / 42;
    const lateral = (dx + across * x) * size / 42;
    const point = cam.project(p.x + right[0] * lateral + shadowX * z, p.y + right[2] * lateral + shadowY * z);
    return [(point.x - ground.x) / scale, (point.y - ground.y) / scale];
  }
  function pad([x, y]: Point, w: number, h: number) {
    c.moveTo(x + w, y);
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  }
  function bone([x, y]: Point, [u, v]: Point, w: number, end: number) {
    const length = Math.max(0.01, Math.hypot(u - x, v - y));
    const nx = (v - y) / length, ny = (x - u) / length;
    c.moveTo(x + nx * w, y + ny * w);
    c.lineTo(u + nx * end, v + ny * end);
    c.quadraticCurveTo(u - ny * end, v + nx * end, u - nx * end, v - ny * end);
    c.lineTo(x - nx * w, y - ny * w);
    c.quadraticCurveTo(x + ny * w, y - nx * w, x + nx * w, y + ny * w);
    c.closePath();
  }
  c.save();
  c.translate(ground.x, ground.y);
  c.scale(scale, scale);
  c.beginPath();
  const hip = project(0, a.hip + 4), shoulders = project(...joint(a, 0, -25)), head = project(...joint(a, 0, -39));
  const build = look(p.id, p.team).build;
  const feet = [cutContact(a, -1, sole(a, a.left)), cutContact(a, 1, sole(a, a.right))];
  bone(hip, shoulders, 12 * build, 13 * build * a.twist);
  pad(hip, 14 * build, 6);
  pad(shoulders, 13 * build * a.twist, 5);
  bone(shoulders, head, 5, 4);
  pad(head, 8.5, 6);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right, arm = side < 0 ? a.front : a.rear;
    const foot = feet[side < 0 ? 0 : 1];
    const toe = project(foot.x, -foot.lift), knee = project(leg[0], leg[1]);
    toe[1] += foot.floor * (1 - a.squish);
    const elbow = project(arm[0], arm[1]), hand = project(arm[2], arm[3]);
    pad(toe, foot.width, 1.8);
    bone(toe, knee, 2.3, 3.7);
    pad(knee, 3.8, 3.1);
    bone(knee, project(side * (a.profile ? 4 : 7), a.hip + 4), 3.8, 6);
    bone(project(...joint(a, side * 12 * build, -25)), elbow, 3.5, 2.6);
    pad(elbow, 2.7, 2.3);
    bone(elbow, hand, 2.7, 1.8);
    pad(hand, 3.6, 2.3);
  }
  // Fade the distant silhouette with the key direction in one fill. Avoid
  // blurring the entire court canvas (especially expensive at high DPR).
  const shade = c.createLinearGradient(0, 0, head[0] * 0.16, head[1] * 1.28);
  shade.addColorStop(0, '#100C22A3');
  shade.addColorStop(0.46, '#19152D78');
  shade.addColorStop(0.8, '#201B3740');
  shade.addColorStop(1, '#201B3700');
  c.fillStyle = shade;
  c.globalAlpha *= 0.76 - clamp(height) * 0.22;
  c.fill();
  const groundAlpha = c.globalAlpha;
  for (const foot of feet) {
    const contact = clamp(1 - height * 8 - foot.lift * 0.24);
    if (!contact) continue;
    // The last trace of a rising sole softens before it leaves the floor.
    c.globalAlpha = groundAlpha * clamp(contact / .65);
    const x = dx + foot.x * across, y = foot.floor * (1 - a.squish);
    oval(c, x, y, (foot.width + 0.9) * contact, 1.65 * contact, '#0B081B65');
    oval(c, x, y, foot.width * contact, 0.84 * contact, '#080616CA');
  }
  c.restore();
}

// A second renderer can consume exactly the same queued action, support
// and landing cues without rasterizing an illustrated player.
export function courtMotion(cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const actor = rimDefender(cam, landingActor(p, s), s);
  const m = prepare(cam, actor, s, timeS);
  prepared.set(p, m);
  if (p.index === s.owner && s.phase === PlayPhase.Pass) recordThrowWrist(cam, s, p, m.pose);
  const floorActor = postFloor(cam,actor,s);
  return {m, floorActor};
}

export function drawPlayerFloorRing(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number, showName = true) {
  // Archived callers opt into legacy effects only when drawing a 2.5D floor ring.
  if (!legacyEffects.takeFootPlants) Object.assign(legacyEffects, { drawTrackedBall, takeBallOverlay, takeFootPlants });
  const {m, floorActor} = courtMotion(cam,p,s,timeS);
  // A catch can leave the swing foot in the air as the dribble starts.
  // Resolve the same leg sample rasterize will reuse before placing its shadow.
  const base = m.pose!;
  const returning = s.phase === PlayPhase.Inbound && p.pose === 'Celebrate_Score' &&
    !!cam.goalHits[p.team]?.dunk && cam.goalHits[p.team]?.finish?.owner === p.index &&
    (base.action === 'idle' || base.action === 'run') && base.ballX === undefined;
  const feet = base.illustrated && !p.z && m.euro?.pose !== base &&
      (returning || (base.action === 'dribble' && !base.transfer && base.ballX !== undefined) ||
        dribbleShuffle(cam, p, s, base))
    ? legContinuity(cam, p, s, base, sole, stepFloor, turnFeet) ?? base
    : base;
  const forShadow = returning ? returnStep(cam, p, s, feet) ?? feet : takeoffBase(cam, p, s, feet, sole, true) ?? feet;
  if (!arenaShadows) bodyShadow(c, cam, floorActor, forShadow);
  drawArchetypeDisc(c, cam, floorActor, s, showName);
  if (arenaShadows) bodyShadow(c, cam, floorActor, forShadow);
}

// Local bounds include the fully extended ponytail, dunk wind-up and shoe tips.
// Multiples of four give whole pixel sizes at quarter-step raster densities.
const left = -80, top = -168, width = 160, height = 184;

function surface(previous: Ctx | undefined, density: number) {
  const c = previous ?? document.createElement('canvas').getContext('2d')!;
  const canvas = c.canvas;
  if (canvas.width !== width * density || canvas.height !== height * density) {
    canvas.width = width * density;
    canvas.height = height * density;
  } else {
    c.resetTransform();
    c.clearRect(0, 0, canvas.width, canvas.height);
  }
  c.setTransform(density, 0, 0, density, -left * density, -top * density);
  c.lineJoin = c.lineCap = 'round';
  return c;
}

// Measure from the inset sleeve. The painted fingers extend beyond the wrist.
function freeArmFit(a: Pose, limb: Arm, shoulder: Point, far: boolean): Arm {
  const handling = a.action === 'dribble' || a.action === 'catch';
  if (!handling && (a.transfer || a.grip || a.clip || a.ballHand || a.outletArms || a.lowReception ||
      (a.action !== 'guard' && a.action !== 'run' && a.action !== 'idle'))) return limb;
  const [x,y] = shoulder;
  const span = Math.hypot(limb[0]-x,limb[1]-y) + Math.hypot(limb[2]-limb[0],limb[3]-limb[1]);
  const limit = handling ? 30.8 : 28.8;
  if (span <= limit) return limb;
  // Shorten both segments together to retain the elbow bend and hand angle.
  let k = limit / span;
  if (handling) {
    if (a.ballX === undefined || a.ballY === undefined) return limb;
    // A hand wrapping past the ball can come back toward its near edge.
    // Stop there, and leave already extended catches and loose bounces alone.
    const dx = limb[2]-x, dy = limb[3]-y;
    const bx = a.ballX-x, by = a.ballY-y;
    const free = a.action === 'dribble' && !a.transfer && !far && a.ballX > 0 && !a.nearPickup;
    if (!free) {
      const d2 = dx*dx + dy*dy, dot = dx*bx + dy*by;
      const disc = dot*dot - d2*(bx*bx + by*by - 10*10);
      const gap = Math.hypot(dx-bx,dy-by);
      if (disc <= 0 || d2 < 1 || gap >= 10) return limb;
      k = 1 - (1 - Math.max(k, (dot-Math.sqrt(disc))/d2)) * ease((10-gap)/3);
    }
  }
  const result = Object.assign([...limb] as Arm,limb);
  for (const j of [0,1,2,3] as const) result[j] = shoulder[j%2] + (limb[j]-shoulder[j%2])*k;
  return result;
}

function arm(c: Ctx, d: Look, a: Pose, pose: Arm, far: boolean, upperOnly = false, afterShoulder?: () => void, forearmOnly = false) {
  const side = far ? 1 : -1;
  // The jacket has inset sleeve sockets below the vector rig's shoulder tips.
  const profile = gripArm(a, pose, side);
  // Rotate just the fingers down over the outside of the bounce.
  const wristTurn = a.clip === 'HookShot' && pose[4] === 'flick' ? pose[5] : a.action === 'dribble' && a.dribbleCurl && side * a.dribbleCurl > 0
    ? a.dribbleCurl * .52
    : pose[4] === 'flick' && a.wristTurn
    ? a.wristTurn * (a.view === 'side' ? 1.72 : -side * .64)
    : pose[4] === 'open' && a.guardRoll !== undefined ? .23 * a.guardRoll - .09 * side : 0;
  // Follow one physical clavicle through the side / rear slot change.
  // Both slots otherwise jump across the shirt before it has turned.
  const marking = a.paintTurn && a.action === 'guard' && a.poseAction === 'guard' &&
    !a.receiveLook && !a.boardTurn && !a.outletArms && hasFreeStride(a, true);
  const shoulder = marking
    ? joint(a, side * (a.view === 'back' ? -1 : 1) * 8.6 * Math.sin(a.paintTurn!.body) / Math.max(.2, a.twist), -22)
    : profile?.shoulder ?? joint(a, side * 8.6, -22);
  const fit = freeArmFit(a, profile?.arm ?? pose, shoulder, far);
  const fitted = a.illustrated ? continuousArm(a, fit, shoulder, far) : fit;
  if (forearmOnly && a.heldRim) {
    // A forearm aimed down the lens belongs behind the ball until it
    // emerges at the rim. Do not stamp a disconnected cuff on its face.
    const {x,y,rx,ry} = a.heldRim;
    const depth = Math.hypot((fitted[0]-x)/rx,(fitted[1]-y)/ry);
    const width = Math.hypot((fitted[2]-x)/rx,(fitted[3]-y)/ry);
    const show = ease((depth-1.02)/.54)*ease((1.85-width)/.43);
    if (!show) return;
    c.globalAlpha *= show;
  }
  study?.limbs.set(pose, { shoulder, arm: fitted, roll: wristTurn });
  if (a.illustrated && drawsSwing(fitted)) {
    const id=a.illustrated;
    paintSwing(c,shoulder,fitted,a.density||1,ctx=>{
      illustratedArm(ctx,shoulder,fitted,far,id,side*a.dir===(a.view==='back' && !a.profileSleeve ? 1 : -1),
        teamUniform(d.team??0),wristTurn,a.boardTurn?undefined:a.quarter,upperOnly,a,afterShoulder);
    });
    return;
  }
  const sleeve = secureProfiles.get(a) ?? a;
  // A backdown stores the physical right hand in the facing frame.
  // The hook keys already own their hand and mirror just the drawing.
  const post = a.view === 'front' ? -1 : 1;
  const rightSlot = a.clip === 'PostBackDown' ? post * a.dir :
    a.clip === 'HookShot' ? post :
    a.dir * ((a.special === 'PassBounce' ? a.view : sleeve.view) === 'back' && !a.profileSleeve ? 1 : -1);
  if (a.illustrated && illustratedArm(c, shoulder,
    fitted, far, a.illustrated, side === rightSlot,
    teamUniform(d.team ?? 0), wristTurn, a.boardTurn ? undefined : sleeve.quarter, upperOnly, sleeve, afterShoulder, forearmOnly)) return;
  afterShoulder?.();
  vectorArm(c, d, joint(a, side * 12 * d.build, -25), pose, far);
}

function drawHeadPart(c: Ctx, a: Pose, draw: typeof illustratedHead | typeof looseHair) {
  if (!a.illustrated) return false;
  const neck = joint(a, 0, -28);
  if (!a.gaze) return draw(c,a,neck,a.illustrated);
  const head = headPose(a);
  c.save();
  c.translate(...neck);
  if (head.dir !== a.dir) c.scale(-1,1);
  const drawn = draw(c,head,[0,0],a.illustrated);
  c.restore();
  return drawn;
}

// The same signed shirt angle owns both the opening and the arm that recedes
// behind it. Drawing direction can reverse before the fabric has turned.
function recedingArm(a: Pose) {
  if (!a.illustrated || a.view !== 'front' || a.boardTurn || a.grip || a.transfer ||
      a.ballX !== undefined || a.outletArms || (a.action !== 'run' && a.action !== 'guard')) return 0;
  const cell = a.paintTurn?.bodyCell;
  if (cell !== undefined) return Math.abs(cell) === 1 ? cell * a.dir : 0;
  const panel = a.quarter ?? a.faceQuarter;
  return !a.profile && panel?.startsWith('torso_front') ? (a.quarter ? (panel.endsWith('right') ? a.dir : -a.dir) : 1) : 0;
}

function outerSleeve(a: Pose) {
  if (!a.illustrated || a.view !== 'back' || a.boardTurn || a.grip || a.transfer || a.runCatch != null ||
      a.ballX !== undefined || a.outletArms || (a.action !== 'run' && a.action !== 'guard')) return 0;
  if (a.paintTurn) return Math.abs(a.paintTurn.bodyCell) === 3 ? Math.sign(a.paintTurn.bodyCell) * a.dir : 0;
  const panel = a.quarter ?? a.faceQuarter;
  return panel?.startsWith('torso_back') ? (a.quarter ? (panel.endsWith('right') ? a.dir : -a.dir) : 1) : 0;
}

function drawQuarterArms(c: Ctx, p: PlayerState, d: Look, a: Pose, lower: Pose, side: number) {
  const far = side > 0;
  arm(c, d, a, far ? a.rear : a.front, far, false, () => drawTorso(c, p, d, a, false, lower));
  arm(c, d, a, far ? a.front : a.rear, !far);
}

// A run can straddle two drawing slots. Let the depth of each bone
// decide the order at the cloth, even while the face changes direction.
let strideLayer:Ctx | undefined;
function drawFreeRun(sprite:Ctx,p:PlayerState,d:Look,a:Pose,lower:Pose) {
  const marking = a.action==='guard' && a.poseAction==='guard';
  if (!a.illustrated || (!marking && a.action!=='run') || a.outletArms || a.transfer || a.runCatch!=null ||
      a.boardTurn || a.grip || a.shotPocket || a.postDepth || a.guardExit!=null || !hasFreeStride(a,marking)) return false;
  const c = strideLayer = surface(strideLayer,a.density);
  openChest(a);
  try {
    drawTorso(c,p,d,a,false,lower,true);
    const facing = a.paintTurn ? Math.cos(a.paintTurn.body) : (a.turnLook?.across ?? a.dir);
    const rearFirst=facing*a.dir*(a.view==='back'?1:-1)<=0;
    arm(c,d,a,rearFirst?a.rear:a.front,rearFirst);
    // Trailing locks are in front of the receding arm, behind the near
    // sleeve. Keep loose hair out of the torso's depth mask.
    if (hasPainting(a)) {
      const neck = joint(a,0,-28);
      if (!splitLocks(a) && (a.paintTurn ? Math.abs(a.paintTurn.headCell)>=3 : a.view==='back')) paintLayer(c,a,neck,'hair');
      paintLayer(c,a,neck,'frontHair');
    }
    arm(c,d,a,rearFirst?a.front:a.rear,!rearFirst);
  } finally {
    closeChest();
  }
  sprite.drawImage(c.canvas,left,top,width,height);
  drawHead(sprite,d,a);
  return true;
}

function drawTorso(c: Ctx, p: PlayerState, d: Look, a: Pose, splitLegs = false, lower = a, depthRun = false) {
  if (a.illustrated) {
    const l = sole(lower, lower.left), r = sole(lower, lower.right);
    const painted = hasPainting(a);
    if (!painted && a.view !== 'back') drawHeadPart(c,a,looseHair);
    illustratedBody(c, lower, [l.x, l.floor - l.lift], [r.x, r.floor - r.lift], a.illustrated, teamUniform(p.team),
      splitLegs ? 'torso' : undefined, undefined, a.paintTurn, secureProfiles.get(a)?.lean);
    // The grip can stay on one side as the chest turns through the camera
    // axis. Only the near deltoid needs to cover the painted armhole.
    if (!depthRun && a.quarter && !a.boardTurn && !recedingArm(a) && !outerSleeve(a) && !secureProfiles.has(a)) {
      const rear = a.quarter.startsWith('torso_back');
      const near = (a.quarter.endsWith('right') ? 1 : -1) * a.dir * (rear ? 1 : -1);
      if (near > 0 || a.view === 'back') {
        arm(c, d, a, near > 0 ? a.rear : a.front, near > 0, true);
      }
    }
    if (painted && !depthRun) {
      if (!splitLocks(a) && (a.paintTurn ? Math.abs(a.paintTurn.headCell) >= 3 : a.view === 'back')) {
        // The head can still face away after the dribble enters profile.
        // Retain the strands on the jersey. The part outside its silhouette
        // is already behind the ball, with the other trailing hair.
        const splitHair = a.transfer && dribbleHair.has(a);
        if (splitHair) { c.save(); c.globalCompositeOperation = 'source-atop'; }
        paintLayer(c, a, joint(a, 0, -28), 'hair');
        if (splitHair) c.restore();
      }
      paintLayer(c, a, joint(a, 0, -28), 'frontHair');
    } else if (!painted && a.view === 'back') drawHeadPart(c,a,looseHair);
    return;
  }
  const { hip, lean, whip } = a;
  const back = a.view === 'back';
  const socket = a.profile ? 4 : 7;
  const toesForward = p.id === 'val_kovacs' && a.square && a.action === 'idle';
  leg(c, d, [-socket, hip + 4], a.left, !a.profile, back, toesForward);
  leg(c, d, [socket, hip + 4], a.right, false, back, toesForward);
  c.save();
  c.translate(0, hip);
  c.rotate(lean);
  c.scale(a.twist, 1);
  uniform(c, d, p.team, whip, back, a.profile);
  c.restore();
}

function drawHead(c: Ctx, d: Look, a: Pose) {
  if (a.boardTurn === 'profile' && a.illustrated && !(a.illustrated === 'soraia_vance' && hasPainting(a))) {
    c.save();
    c.translate(...joint(a, 0, -28));
    if (a.illustrated !== 'dani_reyes') c.scale(1.08, .88);
    const drawn = illustratedHead(c, { ...a, profile: true }, [0, 0], a.illustrated);
    c.restore();
    if (drawn) return;
  }
  if (paintLayer(c, a, joint(a, 0, -28), 'head')) return;
  if (drawHeadPart(c,a,illustratedHead)) return;
  c.save();
  c.translate(...joint(a, 0, -39));
  c.rotate(a.lean * 0.35 + a.tilt);
  const swing = a.whip * (d.style === 'crown' ? 0.32 : 1);
  if (a.view === 'back') backHead(c, d, swing);
  else head(c, d, a.mood, swing, false, a.square, a.profile);
  c.restore();
}

// Reuse the mask across players at the same raster density. Resizing
// a single canvas at every depth change discards its backing store.
const inkMasks = new Map<number, Ctx>();
let liveArm: Ctx | undefined;

// Stroke the assembled alpha silhouette once per cached pose so overlapping
// joints and facial details keep their original line weight.
// At this rear angle the exposed deltoid is shared by the torso and
// live arm. Lighting them separately inks a false cuff across the skin.
function joinShoulder(a: Pose) {
  return a.illustrated === 'dani_reyes' && a.view === 'back' && !a.boardTurn &&
    a.quarter === (a.dir > 0 ? 'torso_back_right' : 'torso_back_left');
}

function outline(sprite: Ctx, density: number, a: Pose, full = sprite !== liveArm) {
  const mask = surface(inkMasks.get(density), density);
  inkMasks.set(density, mask);
  const directional = animePass && a.keySide !== undefined;
  if (a.keySide !== undefined) {
    if (directional && a.illustrated === 'dani_reyes' && nearCatchArm.has(a.rear)) {
      catchShoulderLight(mask, joint(a, 8.6, -22), a.rear);
    }
    // Soraia's new cels already contain the warm underside and turn planes.
    const exposed = directional && a.illustrated === 'soraia_vance';
    const opacity = sprite.globalAlpha;
    if (exposed) sprite.globalAlpha *= soraiaExposure();
    if (directional) silhouetteShade(sprite, mask, a, left, top, width, height);
    // Cut the light from the assembled silhouette to avoid outlining joints.
    mask.save();
    mask.drawImage(sprite.canvas, left, top, width, height);
    mask.globalCompositeOperation = 'destination-out';
    const keyWidth = directional ? .82 : 1.35;
    mask.drawImage(sprite.canvas, left-keyWidth*a.keySide, top+(directional ? .67 : 1.15), width, height);
    if (a.illustrated === 'dani_reyes' && full) {
      // Gaze can reverse independently of the stance. Register the light
      // cutout at the body neck, then use the exact facing of the painting.
      const pose = a.boardTurn === 'profile' ? { ...a, profile: true } : a.gaze ? headPose(a) : a;
      trimDaniLight(mask, pose, joint(a, 0, -28), a.keySide, pose.dir !== a.dir);
    }
    if (full && hasPainting(a)) {
      const neck = joint(a, 0, -28);
      neck[0] -= .68 * a.keySide;
      neck[1] += .55;
      paintLayer(mask, a, neck, 'head');
      paintLayer(mask, a, neck, 'hair');
      paintLayer(mask, a, neck, 'frontHair');
    }
    mask.globalCompositeOperation = 'source-in';
    mask.fillStyle = a.keyColor ?? '#ffdaac';
    mask.fillRect(left,top,width,height);
    mask.restore();
    sprite.save();
    sprite.globalCompositeOperation = 'source-atop';
    const bounce = sprite.createLinearGradient(0,-94,0,0);
    bounce.addColorStop(0,'#ffffff00');
    bounce.addColorStop(.48,'#4439890e');
    bounce.addColorStop(.84,'#25195724');
    bounce.addColorStop(1,'#ffac572e');
    sprite.fillStyle = bounce;
    sprite.fillRect(left,top,width,height);
    sprite.globalAlpha = directional ? .56 : .68;
    sprite.drawImage(mask.canvas,left,top,width,height);
    sprite.restore();
    if (exposed) sprite.globalAlpha = opacity;
    mask.clearRect(left,top,width,height);
  }
  mask.drawImage(sprite.canvas, left, top, width, height);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = '#271529';
  mask.fillRect(left, top, width, height);
  mask.globalCompositeOperation = 'source-over';
  // The art contains its own ink. Keep the outer pass subpixel, with just
  // enough extra contrast at the unlit edge to separate overlapping kits.
  const radius = Math.max(.16, .38 / density);
  const key = directional ? a.keySide! : 0;
  sprite.save();
  sprite.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const x = Math.cos(angle), y = Math.sin(angle);
    sprite.globalAlpha = .54 - .12 * (x * key - y * .86);
    sprite.drawImage(mask.canvas, left + (x - key * .21) * radius, top + (y + .17) * radius, width, height);
  }
  sprite.restore();
}

// Long hair sits behind the independently animated dribble arm.
const hairSurfaces = new WeakMap<Ctx, Ctx>();
const dribbleHair = new WeakMap<Pose, Ctx>();

// Leave a four-unit gutter around the updated area so the light and outline
// sample the surrounding silhouette, including the shorts seam.
const plantCrop = { x: -48, y: -52, w: 96, h: 68, gutter: 4 };

function paintEuroPlant(p: PlayerState, d: Look, a: Pose, plant: EuroPlant, refresh: boolean) {
  const l = sole(a, a.left), r = sole(a, a.right);
  const part = (ctx: Ctx, layer: BodyLayer) => illustratedBody(ctx, a,
    [l.x, l.floor - l.lift], [r.x, r.floor - r.lift], a.illustrated, teamUniform(p.team), layer, plant.side);
  if (refresh || !plant.under || !plant.over || !a.sprite) {
    refresh = true;
    a.sprite = surface(a.sprite, a.density);
    preparePainting(a, !!p.ultReady);
    const under = plant.under = surface(plant.under, a.density);
    const over = plant.over = surface(plant.over, a.density);
    const dribble = p.id === 'amara_okafor' && !a.transfer && a.action === 'dribble' && a.ballX !== undefined;
    if (dribble && hasPainting(a, 'hair')) {
      const hair = surface(hairSurfaces.get(a.sprite), a.density);
      hairSurfaces.set(a.sprite, hair);
      paintLayer(hair, a, joint(a, 0, -28), 'hair');
      outline(hair, a.density, a);
      dribbleHair.set(a, hair);
    } else paintLayer(under, a, joint(a, 0, -28), 'hair');
    if (!dribble) arm(under, d, a, a.rear, true);
    if (a.illustrated && !hasPainting(a)) looseHair(under, a, joint(a, 0, -28), a.illustrated);
    part(under, 'under');
    part(over, 'over');
    if (hasPainting(a)) paintLayer(over, a, joint(a, 0, -28), 'frontHair');
    arm(over, d, a, a.front, false);
    drawHead(over, d, a);
    if (plant.scratch?.canvas.width !== a.sprite.canvas.width) plant.scratch = undefined;
  }
  const { x, y, w, h, gutter } = plantCrop;
  const sprite = refresh ? a.sprite : (plant.scratch ??= surface(undefined, a.density));
  sprite.save();
  if (!refresh) {
    sprite.beginPath();
    sprite.rect(x - gutter, y - gutter, w + 2 * gutter, h + 2 * gutter);
    sprite.clip();
    sprite.clearRect(x - gutter, y - gutter, w + 2 * gutter, h + 2 * gutter);
  }
  sprite.drawImage(plant.under.canvas, left, top, width, height);
  part(sprite, 'plant');
  sprite.drawImage(plant.over.canvas, left, top, width, height);
  outline(sprite, a.density, a);
  sprite.restore();
  if (!refresh) {
    const dx = (x - left) * a.density, dy = (y - top) * a.density;
    const dw = w * a.density, dh = h * a.density;
    a.sprite.save();
    a.sprite.resetTransform();
    a.sprite.clearRect(dx, dy, dw, dh);
    a.sprite.drawImage(sprite.canvas, dx, dy, dw, dh, dx, dy, dw, dh);
    a.sprite.restore();
  }
  plant.dirty = false;
}

const secureProfiles = new WeakMap<Pose, Pose>();

// The palm contact and clock come from the actual reach. The shirt
// selects which forearm crosses in front as the shoulders turn.
function contactPlane(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose) {
  if (!a.illustrated || !a.paintTurn || p.index !== s.owner || p.team !== s.team ||
      s.ultimate || s.oop || s.blocked || s.rimHit || s.stop || a.boardTurn || a.postDepth ||
      p.down || p.stun || p.air || p.z > .04 || p.lay || p.crossAge ||
      a.runCatch != null || a.transfer) return;
  // A gathered jumper can still wear the receiving shirt while the
  // shooter turns to face the basket. Only the layer follows that shirt.
  if (a.action === 'gather' && p.actionId === EWebAction.ShotGather &&
      s.phase === PlayPhase.Carry && p.hold && p.shotCue === 1 && !a.special &&
      !p.pose && !behindScreenJumper.has(p) && !finishTake(cam,s) &&
      lastInboundGrip(cam,p,s,p.actionAge)) return Math.abs(a.paintTurn.bodyCell) >= 3;
  if (p.hold) return;
  const receiving = s.phase === PlayPhase.Carry && p.actionId === EWebAction.CatchBall &&
    a.action === 'catch' && p.actionPartner < 0 && Math.hypot(p.vx,p.vy) < 1.5 &&
    (p.actionFlags & WebActionFlags.ContactActive) && (p.actionFlags & WebActionFlags.TwoHanded);
  const delivery = p.actionId === EWebAction.PassChest && p.pose === 'OB_Pass_Chest' &&
    (a.action === 'gather' || a.action === 'pass') && quickReturn(cam,p,s)?.held;
  const bounce = s.phase === PlayPhase.Pass && p.actionId === EWebAction.PassBounce &&
    a.action === 'pass' && a.view === 'back' && Math.abs(a.paintTurn.bodyCell) === 2 &&
    Math.hypot(p.vx,p.vy) < 1.5;
  if (!receiving && !delivery && !bounce) return;
  return Math.abs(a.paintTurn.bodyCell) >= 3;
}

// During a catch the shirt can stay on the incoming shoulder while
// the actor looks through the lane. Carry the chest and the two sleeve
// roots through that same projection. Feet and hand targets stay live.
function heldBearing(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose) {
  const plane = contactPlane(cam,s,p,a);
  if (plane === undefined) {
    secureProfiles.delete(a);
    return plane;
  }
  const shirt = a.paintTurn!;
  const across = Math.cos(shirt.body), depth = Math.abs(Math.sin(shirt.body));
  const profile = Math.abs(shirt.bodyCell) === 2;
  const view = profile ? 'side' : plane ? 'back' : 'front';
  if (p.actionId === EWebAction.PassBounce) {
    secureProfiles.set(a, { ...a, view, profile, quarter: undefined, turnLook: undefined, receiveLook: undefined });
    return plane;
  }
  if (p.actionId === EWebAction.ShotGather) {
    const open = ease((Math.abs(across)-.68)/.26);
    const hold = open * (1-ease((p.actionAge-.065)/.115));
    if (hold > 0) {
      const lean = a.lean + (Math.abs(a.lean)*across*a.dir-a.lean)*hold;
      const side = profile || a.profile;
      secureProfiles.set(a, {...a, view: side ? 'side' : a.view, profile: side, lean,
        quarter: side ? undefined : a.quarter, turnLook: undefined, receiveLook: undefined});
    } else secureProfiles.delete(a);
    return plane;
  }
  const receive = p.actionId === EWebAction.CatchBall;
  const weight = receive ? Math.max(ease((p.actionAge-.165)/.085),ease((Math.abs(across)-.5)/.36))
    : 1 - ease((p.actionAge-(p.actionSpan-.4)-.09)/.19);
  const lean = a.lean + (Math.abs(a.lean)*across*a.dir-a.lean)*weight;
  secureProfiles.set(a, { ...a, view, profile, lean, twist: .8 + .16 * depth,
    quarter: undefined, turnLook: undefined, receiveLook: undefined });
  return plane;
}

// Keep the near elbow under the ball when both hands close. Without
// the hinge a projected forearm can fold straight through the bicep.
function gripArm(a: Pose, target: Arm, side: number) {
  const frame = secureProfiles.get(a);
  const arm = profileArm(frame ?? a,target,side,joint,balanceJoint);
  if (arm && frame?.profile && a.ballX != null && frame.paintTurn!.bodyCell * side * a.dir < 0) {
    const limb = arm.arm;
    const fold = Math.max(0, 7 - side*(limb[0]-limb[2]));
    const press = ease((19-Math.abs(a.ballX))/7);
    limb[0] += side * Math.min(5, fold) * press;
    balanceJoint(limb,arm.shoulder[0],arm.shoulder[1],limb[2],limb[3],17.5);
  }
  return arm;
}

function rasterize(c: Ctx, cam: CourtCamera, s: MatchState, p: PlayerState, d: Look, m: Motion, wristMoved: boolean, plant?: Pose) {
  let a = m.pose!;
  // Supersample moving outlines so subpixel blits retain detail. Leave the
  // exact projection and squash on the destination, including between ticks.
  const pixels = c.getTransform().a * a.scale;
  // At high DPI the display already supplies most of the extra samples.
  const target = Math.min(4, Math.max(pixels * 1.18, Math.min(2.25, pixels * 1.7)));
  const uniform = teamUniform(p.team);
  const refresh = uniform !== a.uniform || !a.density || Math.abs(target - a.density) > 0.3;
  if (m.euro?.pose === a) {
    if (refresh) a.density = Math.max(0.25, Math.ceil(target * 4) / 4);
    a.uniform = uniform;
    const moving = advancePaintTurn(cam, p, s, a, true);
    if (moving || refresh || m.euro.dirty) paintEuroPlant(p, d, a, m.euro, moving || refresh);
    return;
  }
  const through = turnThrough(cam, p, s, a) ?? backpedalLook(cam, p, s, a);
  if (!through) watchOverShoulder(cam, p, s, a);
  const changedTurn = !through && advancePaintTurn(cam, p, s, a, false);
  const dribble = !a.transfer && a.action === 'dribble' && a.ballX !== undefined;
  const joined = dribble && joinShoulder(a);
  // Resolve the actual pair of feet being painted, after action-specific
  // plant selection. Keep the cached drawing and the authored pose intact.
  const split = !dribble && (a.ballX !== undefined || a.outletArms || a.action === 'release');
  const legs = (split && plant) || a;
  const stride = a.illustrated && legContinuity(cam, p, s, legs, sole, stepFloor, turnFeet);
  const takeoff = takeoffBase(cam, p, s, legs, sole);
  const lower = takeoff ?? (returnStep(cam, p, s, stride || legs) || stride);
  if (s.stop && lower) rememberBlockedFeet(cam, p, s, lower);
  if (lower && m.posterEntry?.airborne && m.posterEntry.at === s.live) m.posterEntry.from = lower;
  if (split && lower && (plant || a.ballX !== undefined || a.outletArms)) plant = lower;
  if (!through && !changedTurn && !refresh && !plant && !m.contact?.planted && (!wristMoved || dribble) &&
      (!lower || a.action === 'idle')) return;
  const landing = a.action === 'release' && (plant || (!refresh && m.contact?.planted));
  if (m.contact) m.contact.planted = false;
  a.uniform = uniform;
  if (refresh) a.density = Math.max(0.25, Math.ceil(target * 4) / 4);
  const sprite = surface(a.sprite, a.density);
  a.sprite = sprite;
  const turn = through?.(a) ?? closeoutPaint(cam, p, s, a);
  if (turn) {
    a = turn.head;
    beginArms(cam, turn.mark, s, a);
  }
  study?.poses.set(m.pose!, { upper: a, lower: plant ?? (lower || legs) });
  if (through) {
    watchOverShoulder(cam, p, s, a);
    advancePaintTurn(cam, p, s, a, true, turn?.body);
  }
  // A guard or two-handed lift can use a fresh surface every frame.
  // Keep the trailing locks with the actor through those repaints.
  const lifting = a.shotPocket && (a.modifier === 'pumpfake' || a.liveGather);
  preparePainting(a, !!p.ultReady, Math.round(s.live * 60),
    (a.action === 'guard' || lifting) && a.paintTurn ? motions.get(p.index) : undefined,
    a.action === 'dribble' && !lifting && a.paintTurn ? motions.get(p.index) : undefined);
  // Keep the receiving cap under the original shirt while the hand
  // closes. Settle onto the new shoulder line over the next four ticks.
  a.liftSocket = a.liveGather && a.view !== 'back' && p.actionId === EWebAction.ShotGather
    ? ease((p.actionAge*60 - 2) / 4) : undefined;
  const plane = heldBearing(cam,s,p,a);
  const liftingSide = lifting && a.paintTurn &&
    Math.sin(a.paintTurn.body) < -.005 && Math.abs(Math.cos(a.paintTurn.body)) > .66
      ? Math.sign(Math.cos(a.paintTurn.body)) * a.dir * (a.view === 'back' ? 1 : -1) : 0;
  const rightForearm = liftingSide ? liftingSide > 0 :
    !!secureProfiles.get(a)?.profile && a.paintTurn!.bodyCell * a.dir < 0;
  // The release axis can point at the rim while the shoulders are
  // still pivoting. Keep the grip on the same side as the painted shirt.
  const hook = a.clip === 'HookShot' && a.action === 'gather' && a.paintTurn;
  const back = hook ? Math.abs(hook.bodyCell) > 2 : plane ?? (a.view === 'back');
  if (hook) a.postDepth = back ? 'behind' : 'front';
  const lift = p.actionId === EWebAction.PumpFake && a.shotPocket;
  const seal = p.actionId === EWebAction.ShotGather && a.liveGather && a.shotPocket;
  const pass = p.actionId === EWebAction.PassBounce && a.action === 'gather' && a.grip &&
    !(p.actionFlags & WebActionFlags.ReleasePassed) && Math.hypot(p.vx,p.vy) < 1.2;
  a.heldRim = undefined;
  if ((lift || seal || pass) && a.illustrated && p.index === s.owner && s.phase === PlayPhase.Carry &&
      !(lift && a.paintTurn ? Math.abs(a.paintTurn.bodyCell) >= 3 : back) &&
      !p.air && !a.postDepth && !s.ultimate && !s.oop && !s.blocked && !s.stop) {
    const ball = ballPoint(cam,s);
    const sx = a.scale * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
    a.heldRim = { x:(ball.x-a.x)*a.dir/sx, y:(ball.y-a.y)/sy,
      rx:11*ball.scale/sx, ry:11*ball.scale/sy };
  }
  dribbleHair.delete(a);
  const hairBack = !splitLocks(a) && (a.paintTurn ? Math.abs(a.paintTurn.headCell) >= 3 : back);
  if ((!hairBack && dribble || farDribble(p, s, a)) && hasPainting(a, 'hair')) {
    const hair = surface(hairSurfaces.get(sprite), a.density);
    hairSurfaces.set(sprite, hair);
    paintLayer(hair, a, joint(a, 0, -28), 'hair');
    outline(hair, a.density, a);
    dribbleHair.set(a, hair);
  } else if (!hairBack) paintLayer(sprite, a, joint(a, 0, -28), 'hair');
  if (!turn && a.illustrated && a.hookDepth != null && a.paintTurn) {
    // The shielding hand reaches forward from the other shoulder. Its
    // forearm recedes at the flank, before it overlaps the ribs. Carry
    // that order through the flick even after the grip has been released.
    const side = (a.ballHand === 'right' ? 1 : -1) * Math.cos(a.paintTurn.body);
    const depth = Math.sin(a.paintTurn.body);
    const high = (a.view === 'front') === (a.ballHand === 'left');
    const shield = () => arm(sprite,d,a,high ? a.front : a.rear,!high);
    const thrower = () => arm(sprite,d,a,high ? a.rear : a.front,high);
    const showShield = depth * .55 > side;
    const showHand = depth * .46 > -side;
    if (a.action === 'gather') a.postDepth = showHand ? 'front' : 'behind';
    if (!showShield) shield();
    if (!showHand) thrower();
    drawTorso(sprite,p,d,a,false,lower || legs);
    if (showShield) shield();
    if (showHand && side <= 0) thrower();
    drawHead(sprite,d,a);
    if (showHand && side > 0) thrower();
    outline(sprite,a.density,a);
    return;
  }
  if (!turn && !dribble && !landing && drawFreeRun(sprite,p,d,a,lower || legs)) {
    outline(sprite,a.density,a);
    return;
  }
  const highHand = a.action === 'release' || a.action === 'block' || a.action === 'dunk';


  // Both hands still lie in front of a frontal jersey when possession
  // moves from the pass to the receiver. Keep the guide over the shirt.
  // A guide peeling down the near flank can move into the rear drawing
  // slot as the back comes into view. The ball remains on the far side.
  const nearGuide = back && (a.runCatch ?? 0) > .48 && a.dribbleSide === -1;
  const frontShot = (hook && !back) || (plane === false && Math.abs(a.paintTurn!.bodyCell) < 2) || (plane !== true && a.frontalJumper) || (a.runCatch != null && a.view === 'front' && a.ballX != null) || nearGuide;
  // A frontal running arm swings across the jersey, including on the
  // camera-far side. Burying it behind the shirt cuts it off at the elbow.
  const pump = a.turnLook && a.turnLook.depth > .28 && a.turnLook.weight > .5;
  const outer = !turn && !dribble && !frontShot && !landing ? outerSleeve(a) : 0;
  const frontPump = a.illustrated && (a.view === 'front' || pump) && !dribble && a.ballX === undefined &&
    !a.outletArms && !landing && (a.action === 'run' || a.action === 'guard' || a.action === 'catch');
  // During an over-shoulder catch the supporting forearm overlaps the
  // guide hand. Paint the fingers first so they stay behind the elbow.
  const cradle = back && nearCatchArm.has(a.rear);
  if (cradle) arm(sprite, d, a, a.front, false);
  // The sleeve slots change at the rear view boundary. The illustrated
  // shirt can still show the near armhole in profile or three-quarter.
  // Follow that arm through the bounce, including a real hand exchange.
  const shirtCell = (a.paintTurn?.bodyCell ?? 0) * a.dir
  const nearCarry = (shirtCell === 2 || shirtCell === 3) && a.shirtYaw != null &&
    a.view === 'back' && 'attackLoad' in a && a.action === 'dribble' && a.transfer && a.outletArms &&
    !a.grip && !a.shotPocket && !a.liveGather && !a.special && a.runCatch == null && !through && !turn &&
    p.actionId === EWebAction.Dribble && p.index === s.owner && s.phase === PlayPhase.Carry
  if (!nearCarry && !dribble && !frontShot && !frontPump && outer <= 0) arm(sprite, d, a, rightForearm ? a.front : a.rear, !rightForearm);
  // Both hands reach away from the viewer on a back-facing pass or gather.
  const nearSleeve = a.turnLook && a.turnLook.depth > -.79 && Math.hypot(p.vx,p.vy) < 1.45 && a.turnLook.weight > .7 &&
    (a.action === 'idle' || a.action === 'run') && a.ballX === undefined && !a.grip;
  // The closer sleeve emerges along the edge of the hair and yoke
  // before the face reaches profile during the first retreating step.
  const retreatArm = a.guardExit !== undefined && a.turnLook && a.turnLook.depth > -.55;
  const acrossChest = !cradle && (retreatArm || nearSleeve || (!!turn && 'acrossChest' in turn && turn.acrossChest === true));
  if (back && !cradle && !acrossChest && outer >= 0 && !liftingSide) arm(sprite, d, a, a.front, false);
  if ((a.ballX !== undefined || a.outletArms || landing || cradle) && !dribble && !through) {
    // Only recompose the moving arms between ticks on two-handed moves.
    const layers = (m.contact ??= {});
    const separateHead = !back && !highHand && !frontShot;
    // A replay turn can reuse a rasterized pose but enter a fresh set of
    // contact layers. Its density alone doesn't guarantee a torso or head.
    if (changedTurn || refresh || !layers.torso || layers.separateHead!==separateHead || (plant && !layers.splitLegs)) {
      layers.torso = surface(layers.torso, a.density);
      layers.separateHead=separateHead;
      layers.splitLegs = !!plant;
      drawTorso(layers.torso, p, d, a, layers.splitLegs, takeoff);
      if (separateHead) layers.head = surface(layers.head, a.density);
      drawHead(separateHead ? layers.head! : layers.torso, d, a);
    }
    if (layers.splitLegs) {
      // On an interruption restore normal legs even if the wrists have not moved.
      const legs = plant ?? a, l = sole(legs, legs.left), r = sole(legs, legs.right);
      illustratedBody(sprite, legs, [l.x, l.floor - l.lift], [r.x, r.floor - r.lift],
        legs.illustrated, uniform, 'legs');
      layers.planted = !!plant;
    }
    sprite.drawImage(layers.torso.canvas, left, top, width, height);
    if (nearCarry) arm(sprite, d, a, a.rear, true);
    else if (!back || liftingSide) arm(sprite, d, a, rightForearm ? a.rear : a.front, rightForearm);
    if (separateHead) sprite.drawImage(layers.head!.canvas, left, top, width, height);
    if (frontShot) arm(sprite, d, a, a.rear, true);
  } else if (!turn && frontPump && recedingArm(a)) {
    drawQuarterArms(sprite, p, d, a, lower || legs, recedingArm(a));
    drawHead(sprite, d, a);
  } else {
    if (turn) {
      const base = lower || legs, l = sole(base, base.left), r = sole(base, base.right);
      illustratedBody(sprite, base, [l.x, l.floor - l.lift], [r.x, r.floor - r.lift], base.illustrated, uniform, 'legs');
      drawTorso(sprite, p, d, a, true, turn.body);
    } else drawTorso(sprite, p, d, a, false, lower || a);
    if (outer) arm(sprite, d, a, outer > 0 ? a.rear : a.front, outer > 0);
    else if (frontPump) arm(sprite, d, a, a.rear, true);
    if ((!back || acrossChest || liftingSide) && outer >= 0 && !highHand && !frontShot) {
      const sleeveOnly = !!turn && 'sleeveOnly' in turn && turn.sleeveOnly === true;
      arm(sprite, d, a, rightForearm ? a.rear : a.front, rightForearm, sleeveOnly);
    }
    drawHead(sprite, d, a);
    if (frontShot) arm(sprite, d, a, a.rear, true);
    if (!back && (highHand || frontShot)) arm(sprite, d, a, a.front, false);
  }
  if (a.illustrated && !joined) outline(sprite, a.density, a);
}

let studySurface: Ctx | undefined;
let studySlot = 0;

function paint(c: Ctx, d: Look, a: Pose) {
  c.save();
  c.translate(a.x, a.y);
  c.scale(a.dir * a.scale * (1 + a.squish * 0.6), a.scale * (1 - a.squish));
  if (study?.active) {
    const fitted = study.poses.get(a);
    const draw = fitted?.upper ?? a;
    if (!a.transfer && a.action === 'dribble' && a.ballX !== undefined) {
      liveArm = surface(liveArm, a.density);
      arm(liveArm, d, a, deflectionHand.get(a) ?? a.rear, true);
    }
    const ink = studySurface = surface(studySurface, a.density);
    if (study.paint(ink, studySlot, d, draw, fitted?.lower ?? a, joint, sole)) {
      c.drawImage(ink.canvas, left, top, width, height);
      c.restore();
      return;
    }
  }
  // Keep the live arm out of the stepped sprite. A bounce then costs a
  // single limb drawing without clearing and copying a full player bitmap.
  if (!a.transfer && a.action === 'dribble' && a.ballX !== undefined) {
    c.lineCap = c.lineJoin = 'round';
    if (a.illustrated) {
      const hair = dribbleHair.get(a);
      if (hair) c.drawImage(hair.canvas, left, top, width, height);
      const limb = liveArm = surface(liveArm, a.density);
      arm(limb, d, a, deflectionHand.get(a) ?? a.rear, true);
      const join = joinShoulder(a);
      if (join) limb.drawImage(a.sprite!.canvas, left, top, width, height);
      outline(limb, a.density, a, join);
      c.drawImage(limb.canvas, left, top, width, height);
      if (join) { c.restore(); return; }
    } else arm(c, d, a, deflectionHand.get(a) ?? a.rear, true);
  }
  c.drawImage(a.sprite!.canvas, left, top, width, height);
  c.restore();
}

interface Carrier {
  player: PlayerState;
  pose: Pose;
}

interface BallOverlay {
  point: ProjectedPoint;
  carrier?: Carrier;
  ignoredThrower?: number;
  occluded: boolean;
}

// Start tracking at the actual paint call so only sprites drawn in front
// of the ball can obscure it, including on same-depth ties and camera turns.
const ballOverlays = new WeakMap<Ctx, BallOverlay>();

// When the far hand passes behind a profile shirt, a circular arm
// repaint over the ball would also bring its elbow through the jersey.
// Let the assembled player hide the covered part of the ball instead.
function farDribble(p: PlayerState, s: MatchState, a: Pose) {
  return p.actionId === EWebAction.Dribble && s.phase === PlayPhase.Carry && p.index === s.owner &&
    a.view === 'side' && a.profile && a.illustrated && a.dribbleSide === 1 && a.transfer && a.outletArms &&
    !a.shotPocket && !a.liveGather && !a.grip && !a.special && a.runCatch == null && !a.nearPickup &&
    !p.hold && !p.lay && !s.oop && !s.ultimate && !s.blocked && hasDribbleSocket(p, s, a);
}

function feedsJumper({actionId:id}: PlayerState) {
  return id === EWebAction.Dribble || id === EWebAction.CatchBall ||
    id === EWebAction.TT_Jab_L || id === EWebAction.TT_Jab_R ||
    id === EWebAction.TT_Go_L || id === EWebAction.TT_Go_R;
}

export function drawTrackedBall(c: Ctx, cam: CourtCamera, s: MatchState, point: ProjectedPoint, carrier?: Carrier, ignoredThrower?: number) {
  rememberCarryFlight(cam, s, point);
  rememberReturn(cam, s, point);
  if (carrier && feedsJumper(carrier.player))
    rememberJumperBounce(cam, s, point, carrier.pose);
  ballExposure(c, cam, s, point);
  basketball(c, cam, s, point);
  if (s.stop) drawStopImpact(c, cam, s);
  else rememberStopEntry(cam,s,point);
  const cup = carrier && carrier.pose.action === 'gather' && carrier.pose.view === 'front' &&
    carrier.pose.grip && carrier.player.actionId === EWebAction.PassBounce && s.phase === PlayPhase.Carry &&
    !(carrier.player.actionFlags & WebActionFlags.ReleasePassed) && !carrier.player.air &&
    !s.ultimate && !s.oop && !s.blocked && Math.hypot(carrier.player.vx, carrier.player.vy)<1.2;
  const held = cup || (carrier && contactPlane(cam,s,carrier.player,carrier.pose) === false);
  const receiving = held || carrier?.pose.action === 'catch' || carrier?.pose.action === 'rebound';
  const grip = s.phase === PlayPhase.Dunk || orbitalGrip(s) || helixAttached(s) || !!driveTell(s) || !!finishTake(cam,s);
  if (carrier?.pose.heldRim) {
    // The inside hand can pass behind the cheek on a lift. Transfer the
    // visible grip onto the outer edge as it rises above the shoulder.
    const a = carrier.pose, rim = carrier.pose.heldRim, d = look(carrier.player.id,carrier.player.team);
    const high = ease((joint(a,0,-28)[1]-rim.y+6)/10)*ease((rim.x-3)/7);
    c.save();
    c.beginPath();
    c.arc(point.x,point.y,12.9*point.scale,0,Math.PI*2);
    c.clip();
    c.translate(a.x,a.y);
    c.scale(a.dir*a.scale*(1+.6*a.squish),a.scale*(1-a.squish));
    c.lineCap = c.lineJoin = 'round';
    if (high > 0) {
      c.save();
      c.globalAlpha *= high;
      arm(c,d,a,a.rear,true,false,undefined,true);
      c.restore();
    }
    if (high < 1) {
      c.globalAlpha *= 1-high;
      arm(c,d,a,a.front,false,false,undefined,true);
    }
    c.restore();
  } else if (carrier && (grip || receiving || carrier.pose.action === 'dribble' || carrier.pose.action === 'cross')) {
    // Restore the palm through the glow at the apex. During a crossover
    // keep the clip tight so the forearm cannot overpaint the other leg.
    const { player: p, pose: a } = carrier;
    const distance = (w: Arm) => Math.hypot(
      a.x + w[2] * a.dir * a.scale * (1 + a.squish * .6) - point.x,
      a.y + w[3] * a.scale * (1 - a.squish) - point.y);
    // A symmetric grip can give both wrists the same projected radius.
    // Keep the near cuff in front until the other hand takes the ball.
    const take = a.action === 'dunk' && s.dunkClip === 'Dunk_Tomahawk' ? dunkFrame(s) : undefined;
    const both = take?.name === 'Dunk_F_Poster' && (take.gripBlend ?? take.weights).every(w => w === 1);
    const near = both && distance(a.front) <= Math.min(12.1 * point.scale, distance(a.rear) + 2.4 * point.scale);
    const side = cup || (held && p.actionId === EWebAction.ShotGather && a.view === 'side') ? -1 :
      held && a.paintTurn!.bodyCell ? -Math.sign(a.paintTurn!.bodyCell) * a.dir :
      postPalm.has(a) ? 1 : a.nearPickup || near ? -1 : grip ? (distance(a.front) <= distance(a.rear) ? -1 : 1)
      : (a.action === 'dribble' || a.action === 'cross') && a.dribbleSide ? a.dribbleSide
      : receiving || (a.ballX ?? 0) < 0 ? -1 : 1;
    const wrist = side < 0 ? a.front : (deflectionHand.get(a) ?? a.rear);
    const reach = (a.ballY! - wrist[3]) * a.scale * (1 - a.squish) / point.scale;
    const overlap = cup || (held && p.actionId === EWebAction.ShotGather);
    if (overlap ? distance(wrist) <= 11.5 * point.scale + 5*a.scale : grip ? distance(wrist) <= 12.1 * point.scale : reach < 17) {
      const d = look(p.id, p.team);
      c.save();
      c.beginPath();
      c.arc(point.x, point.y, point.scale * (a.action === 'dribble' ? 16 : 11.5), 0, Math.PI * 2);
      c.clip();
      c.translate(a.x, a.y);
      c.scale(a.dir * a.scale * (1 + a.squish * 0.6), a.scale * (1 - a.squish));
      c.lineCap = c.lineJoin = 'round';
      const overlay = study?.active && a.density ? studySurface = surface(studySurface, a.density) : undefined;
      if (overlay && study?.palm(overlay, p.index, d, a, wrist, side)) {
        c.drawImage(overlay.canvas, left, top, width, height);
      } else arm(c, d, a, wrist, side > 0, false, undefined, held);
      c.restore();
    }
  }
  ballOverlays.set(c, { point, carrier, ignoredThrower, occluded: false });
}

function coversBall(a: Pose, b: ProjectedPoint, other: boolean) {
  // Test the ball centre in sprite space. The raster cache also contains
  // transparent padding for extended poses and would over-report hits.
  const y = (b.y - a.y) / (a.scale * (1 - a.squish));
  const x = ((b.x - a.x) * a.dir) / (a.scale * (1 + a.squish * 0.6));
  const segment = ([sx, sy]: Point, [ex, ey]: Point, width: number) => {
    const dx = ex - sx, dy = ey - sy;
    const u = clamp(((x - sx) * dx + (y - sy) * dy) / Math.max(1, dx * dx + dy * dy));
    return Math.hypot(x - sx - u * dx, y - sy - u * dy) <= width;
  };
  if (segment(joint(a, 0, -39), joint(a, 0, -30), 9) ||
      segment(joint(a, 0, -23), [0, a.hip], 14)) return true;
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right, arm = side < 0 ? a.front : a.rear;
    const knee: Point = [leg[0], leg[1]], elbow: Point = [arm[0], arm[1]];
    if (segment([(a.profile ? 4 : 7) * side, a.hip + 4], knee, 7) || segment(knee, [leg[2], leg[3]], 5) ||
        segment(joint(a, side * 12, -25), elbow, 4) || segment(elbow, [arm[2], arm[3]], 4)) return true;
  }
  return other && lengthCovers(a, (x - left) * a.density, (y - top) * a.density);
}

export function takeBallOverlay(c: Ctx) {
  const overlay = ballOverlays.get(c);
  ballOverlays.delete(c);
  return overlay;
}

let chestSprite: Ctx | undefined;
export function drawCartoonPlayer(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, timeS: number) {
  const m = prepared.get(p) ?? prepare(cam, rimDefender(cam, landingActor(p, s), s), s, timeS);
  prepared.delete(p);
  const base = m.pose!;
  const a = p.index === s.owner && (p.pose === 'Pass_Chest' || p.pose === 'OB_Pass_Baseball')
    ? chestRelease(cam, p, s, base, joint, s.phase === PlayPhase.Carry ? ballPoint(cam, s) : undefined)
    : base;
  if (s.stop) {
    const [u,v] = joint(a,0,-28);
    rememberStopHead(p,a.x+u*a.dir*a.scale,a.y+(v-8)*a.scale,a.scale);
  }
  const d = look(p.id, p.team);
  if (a.illustrated) beginArms(cam, p, s, a);
  if (a !== base) {
    a.sprite = chestSprite;
    a.density = 0;
    rasterize(c, cam, s, p, d, { ...m, pose: a, contact: undefined }, true);
    chestSprite = a.sprite;
  } else {
    // Start the split on a fresh drawing to keep the torso at the existing cadence.
    const step = !a.density || m.contact?.planted
      ? (p.id === 'mina_takahashi' ? minaLanding(cam, p, s, a) : landStep(cam, p, s, a))
        ?? jumpRunout(cam, p, s, a)
        ?? profileDeparture(cam, p, s, a)
      : undefined;
    rasterize(c, cam, s, p, d, m, m.wristMoved, (landingLegs(a) || receivePlant(a)) ? a : step ?? highReleasePlant(cam, p, s, a));
    m.wristMoved = false;
  }
  const carrying = s.owner === p.index && attached(s);
  // A chest-side hold is on the far side of a back-facing player. Paint
  // the ball first so the jersey hides only the part that actually overlaps.
  const receipt = carrying && a.action === 'dribble' ? receipts.get(cam) : undefined;
  // The seated fake uses a dribble pose while both palms hold the
  // ball in front of the chest. Continue the gather's depth through it.
  const farFake = p.actionId === EWebAction.PumpFake && !!a.shotPocket &&
    (a.paintTurn ? Math.abs(a.paintTurn.bodyCell) >= 3 : a.view === 'back');
  const farHold = carrying && (a.view === 'back' || a.catchTurn) && !a.postDepth &&
    (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Tell) &&
    (a.action === 'gather' || a.action === 'catch' || a.action === 'rebound' ||
      // The retreat keeps the ball on the chest side until it clears the hip.
      (p.actionId === EWebAction.TT_Retreat && p.actionAge < .145) ||
      (receipt?.high && receipt.id === p.id && receipt.time === s.live)) &&
    !finishTake(cam, s) && !orbitalGrip(s) && !helixAttached(s);
  const behind = carrying && (contactPlane(cam,s,p,a) ?? (deflectionFar.has(a) || farDribble(p, s, a) ||
    (a.view === 'back' && loadTom(cam, p, s, facing(cam, p).dir, a.ballX ?? Infinity)?.behind) ||
    farHold || farFake || (a.view === 'back' && (shielded.has(a) || farOrbit(cam, s) ||
      a.runCatch != null && Math.abs(a.ballX ?? Infinity) < 17)) ||
    (a.action === 'gather' && a.view === 'back' && crossingScoop(finishTake(cam, s))) ||
    // Mina gathers the right layup across her chest on the far side of the jersey.
    (p.id === 'mina_takahashi' && a.action === 'gather' && a.view === 'back' &&
      a.ballHand === 'right' && cam.getCameraMode() === '2k' && s.phase === PlayPhase.Carry &&
      finishTake(cam, s)?.actionId === 'Layup_R') ||
    farBaseball(cam, p, s) || behindScreenJumper.has(p) || a.postDepth === 'behind' || handlePath(cam, p, s)?.behind ||
    (a.view === 'back' && farReturn.get(cam)?.receiver === p.index && Math.abs(a.ballX ?? Infinity) < 18) ||
    (a.action === 'gather' && a.view === 'back' && a.ballHand === 'left' && a.front[3] >= a.hip - 32 &&
      s.phase === PlayPhase.Carry && cam.getCameraMode() === '2k' && finishTake(cam, s)?.style === 'insideHand')));
  drawMotionInk(c, cam, p, s, a);
  if (behind) {
    // The swinging hair trails the far hand. Keep the outside arc
    // visible as the bounce emerges on the other side of the shirt.
    const hair = a.transfer && dribbleHair.get(a);
    if (hair) {
      c.save();
      c.translate(a.x, a.y);
      c.scale(a.dir * a.scale * (1 + a.squish * .6), a.scale * (1 - a.squish));
      c.drawImage(hair.canvas, left, top, width, height);
      c.restore();
    }
    const point = lowRecoveryPoint(cam, s, ballPoint(cam, s));
    if (feedsJumper(p)) rememberJumperBounce(cam, s, point, a);
    drawTrackedBall(c, cam, s, point);
  }
  if (study) studySlot = p.index;
  paint(c, d, a);
  const [headX, headY] = joint(a, 0, -39);
  trackAlertHead(p.index, a.x + headX * a.dir * a.scale * (1 + a.squish * .6),
    a.y + headY * a.scale * (1 - a.squish), a.scale);
  if (a.clip === 'LaidOut' && p.actionPhase > .3 && p.actionPhase < .91) {
    const [hx, hy] = joint(a, 0, -39);
    const t = p.actionPhase - .3;
    const size = clamp(Math.min(t, .61 - t) * 12);
    c.save();
    c.translate(a.x + hx * a.dir * a.scale * (1 + a.squish * .6), a.y + hy * a.scale * (1 - a.squish));
    c.scale(a.scale, a.scale);
    for (let i = 0; i < 3; i++) {
      const angle = t * 16 + i * Math.PI * 2 / 3;
      star(c, 17 * Math.cos(angle), -24 + 4 * Math.sin(angle), size * (5 + Math.sin(angle)), angle);
    }
    c.restore();
  }
  // Attached balls share the owner's depth, even when the dribble is on the far side.
  if (carrying) {
    if (!behind) drawTrackedBall(c, cam, s, lowRecoveryPoint(cam, s, ballPoint(cam, s)), { player: p, pose: a });
  }
  else {
    const ball = ballOverlays.get(c);
    if (ball && !ball.occluded && p.index !== ball.ignoredThrower) ball.occluded = coversBall(a, ball.point, p.index !== s.owner);
  }
}

const witnessed = new WeakMap<CourtCamera,{owner:number;serial:number;time:number;lift:number}>();
function secondLift(cam:CourtCamera,p:PlayerState,s:MatchState,scale:number) {
  if (p.index !== s.owner) return 0;
  const prev=witnessed.get(cam);
  witnessed.delete(cam);
  if (cam.getCameraMode()!=='2k'||p.actionId!==EWebAction.Putback||p.team!==s.team||s.oop||s.ultimate||p.down||p.stun||s.blocked||s.rimHit) return 0;
  if (s.phase===PlayPhase.Carry && p.pose==='Rebound_Catch' && p.z>.39) {
    const lift=(cam.project(p.x,p.y).y-cam.project(p.x,p.y,p.z).y)/scale;
    witnessed.set(cam,{owner:p.index,serial:p.actionSerial,time:s.live,lift});
    return 0;
  }
  const t=s.playElapsed??1;
  if (!prev||prev.owner!==p.index||prev.serial!==p.actionSerial||p.pose!=='Putback'||s.phase!==PlayPhase.Shot||p.z||t<0||t>.24||s.live<prev.time||s.live-prev.time>.084) return 0;
  prev.time=s.live;witnessed.set(cam,prev);
  const u=t/.24;
  return prev.lift*(1-u*u*(3-2*u));
}
function peel(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose){
  const prev=witnessed.get(cam), t=s.playElapsed??1;
  if(a.density||!prev||prev.time!==s.live||p.index!==prev.owner||s.phase!==PlayPhase.Shot||p.actionId!==EWebAction.Putback||a.view!=='back'||t>.16)return;
  const u=Math.max(0,(t-.05)/.11),w=1-u*u*(3-2*u);
  const r=a.rear;
  if(r[2]<8||r[3]>-80)return;
  const [sx,sy]=joint(a,8.6,-22);
  const dx=r[2]+7*w-sx,dy=r[3]+14*w-sy;
  const len=Math.hypot(dx,dy),k=Math.min(1,35.5/len);
  const bend=Math.min(7*w,Math.sqrt(Math.max(0,18*18-len*len*k*k/4)))/len;
  a.rear=[sx+dx*k*.5-dy*bend,sy+dy*k*.5+dx*bend,sx+dx*k,sy+dy*k,'open',r[5]];
}

function finishBounceArm(m: Arm, sx: number, sy: number, side: number, w: number): Arm {
  m[5] += (-.3 * side - m[5]) * w;
  const k = Math.max(1, Math.hypot(m[2] - sx, m[3] - sy) / 35.5);
  m[2] = sx + (m[2] - sx) / k;
  m[3] = sy + (m[3] - sy) / k;
  balanceJoint(m, sx, sy, m[2], m[3], 18);
  return m;
}

// Fold the elbows toward the ribs as the ball rises into the palms.
function lowerBounce(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  const rem = (s.playDuration ?? 0) - (s.playElapsed ?? 0);
  if (rem <= 0 || rem >= .124 || a.action !== 'catch' ||
    p.air || p.stun || p.down || s.paused || s.freeze || !bounceArrival(cam, p, s)) return;
  const target = baseballSocket(cam, s, p);
  const set = target && setReceiver(p, s.players[s.owner]);
  if (a.view !== 'front' && a.view !== 'back' && !(a.view === 'side' && (set || cam.getCameraMode() === 'sideline'))) return;
  const e = clamp((Math.abs(facing(cam, p).across) - .65) / .33);
  const cx = target?.x ?? 24 * e * e * (3 - 2 * e);
  if (a.view === 'side') {
    const pocket = Math.max(20, cx);
    const reach = ease((.125 - rem) / .117), w = ease((.122 - rem) / .044);
    const catchArm = (arm: Arm, sign: number): Arm => {
      const [sx, sy] = joint(a, sign * 8.6, -22);
      const rear = sign > 0;
      const wx = (rear ? 14 : 1) * (1 - reach) + (pocket + sign * 8.4) * reach;
      const wy = -46 - 11 * reach;
      const ex = (rear ? 7 : -6) * (1 - reach) + (rear ? pocket - 1 : pocket - 21) * reach;
      const ey = -54 + reach * (rear ? 4 : 1);
      const target = [ex, ey, wx, wy];
      const m: Arm = [...arm];
      for (const i of [0, 1, 2, 3] as const) m[i] += (target[i] - m[i]) * w;
      return finishBounceArm(m, sx, sy, sign, w);
    };
    return { ...a, front: catchArm(a.front, -1), rear: catchArm(a.rear, 1) };
  }
  const t = clamp((.124 - rem) / .116), w = ease(t), lift = Math.sin(Math.PI * t);
  const cup = (limb: Arm, side: number): Arm => {
    const [sx, sy] = joint(a, side * 8.6, -22);
    const wx = cx + side * (7.6 + 4 * (1 - t)), wy = -57 + 6 * lift;
    const fold = clamp(1 - Math.hypot(wx - sx, wy - sy) / 32);
    const ex = (sx + wx) / 2 + side * (side > 0 ? 2 : 5), ey = (sy + wy) / 2 + 3 + 14 * fold + (side > 0 ? 6 : 0);
    const m: Arm = [...limb];
    const goal = [ex, ey, wx, wy];
    for (const i of [0, 1, 2, 3] as const) m[i] += (goal[i] - m[i]) * w;
    m[0] += side * 5 * lift;
    if (target && cx > 16 && side > 0 && a.view === 'back') {
      m[0] -= 8 * t * lift;
      m[1] -= 9 * lift;
    }
    // Keep the far palm open until the incoming ball reaches the chest.
    if (side > 0 && a.view === 'front') m[2] -= (set ? .5 : 4) * lift;
    return finishBounceArm(m, sx, sy, side, w);
  };
  return { ...a, front: cup(a.front, -1), rear: cup(a.rear, 1) };
}

const throwPocket = new WeakMap<CourtCamera, {
  side: boolean; owner: number; id: string; serial: number; at: number; dir: number; front: Arm; rear: Arm;
}>();

// When a long pass leaves directly from a wide dribble, let the throwing
// wrist follow the ball before it folds back toward the chest.
function runningThrow(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined) {
  if (s.owner !== p.index || !a) return;
  const side = cam.getCameraMode() === 'sideline' && a.view === 'side';
  if (!side && (cam.getCameraMode() !== '2k' || a.view !== 'back')) return;
  if (s.phase === PlayPhase.Carry && p.actionId === EWebAction.Dribble && !p.crossAge &&
      !p.hold && !p.air && !s.ultimate && s.ballZ > .82 &&
      (side ? a.rear[2] > 20 && a.front[3] < -44 : a.front[2] < -18)) {
    throwPocket.set(cam, { side, owner: p.index, id: p.id, serial: p.actionSerial, at: s.live,
      dir: a.dir, front: [...a.front], rear: [...a.rear] });
    return;
  }
  if (side && s.phase === PlayPhase.Carry) {
    throwPocket.delete(cam);
    return;
  }
  const h = throwPocket.get(cam);
  const age = s.playElapsed ?? 0;
  if (!h || h.side !== side || h.owner !== p.index || h.id !== p.id || h.dir !== a.dir ||
      s.phase !== PlayPhase.Pass || p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Baseball' ||
      ((p.actionSerial - h.serial) & 65535) !== 1 || p.stun || p.down || s.blocked || s.rimHit ||
      s.ultimate || s.oop || s.message === 'PASS TIP' || s.live <= h.at ||
      (side && (s.paused || s.freeze || p.air || s.players[p.actionPartner]?.team !== p.team)) ||
      age <= 0 || age >= .125 || Math.abs(s.live - h.at - age) > .055) return;
  const t = age / .125, w = 1 - t * t * (3 - 2 * t);
  const fold = (key: 'front' | 'rear', sign: number): Arm => {
    const arm: Arm = [...a[key]];
    for (const i of [0,1,2,3,5] as const) arm[i] += (h[key][i] - arm[i]) * w;
    if (side) {
      // Drop the guide hand in an arc while the throwing wrist extends.
      const arc = Math.sin(Math.PI * t);
      if (key === 'front') {
        arm[0] -= 5 * arc;
        arm[2] += 2 * arc;
        arm[3] += 3 * arc;
      } else {
        arm[2] -= 4 * arc * arc;
      }
    } else if (key === 'front') {
      const turn = Math.sin(Math.PI * t);
      arm[0] -= 3 * turn;
      arm[2] += 4 * turn;
      arm[3] += 6 * turn;
    }
    const [x,y] = joint(a, sign * 8.6, -22);
    balanceJoint(arm, x, y, arm[2], arm[3], 18);
    return arm;
  };
  return { ...a, front: fold('front', -1), rear: fold('rear', 1) };
}

// Fold the guide arm from the final receiving pose into the first low push.
const releasedCatch = new WeakMap<CourtCamera, {
  id: string;
  slot: number;
  serial: number;
  mode: string;
  lastCatch: number;
  time: number;
  start: number;
  dir: number;
  view: string;
  rear: Arm;
  front: Arm;
}>();
function catchDrive(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion) {
  if (s.owner !== p.index)
    return;
  const a = m.pose, h = releasedCatch.get(cam), mode = cam.getCameraMode();
  releasedCatch.delete(cam);
  if (!a || !a.illustrated || s.phase !== PlayPhase.Carry || p.air || p.stun || p.down || p.crossAge || p.hold || p.lay || s.ultimate || s.oop || s.blocked || s.freeze || s.paused)
    return;
  const lateral = (s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY;
  if (lateral * a.dir < .26)
    return;
  if (p.actionId === EWebAction.CatchBall && p.actionPhase > .78 && s.ballZ < .92 &&
    ((mode === '2k' && a.view === 'back') || (mode === 'sideline' && a.view === 'side'))) {
    releasedCatch.set(cam, { id: p.id, slot: p.index, serial: p.actionSerial, mode, lastCatch: s.live, time: s.live, start: s.live + p.actionSpan - p.actionAge, dir: a.dir, view: a.view, rear: [...a.rear], front: [...a.front] });
    return;
  }
  if (!h || h.slot !== p.index || h.mode !== mode || h.id !== p.id || s.live < h.time || s.live - h.time > .07 || h.dir !== a.dir || h.view !== a.view ||
    p.actionId !== EWebAction.Dribble || ((p.actionSerial - h.serial) & 65535) !== 1 || p.actionPhase < .78 || s.ballZ > .72)
    return;
  const age = s.live - h.start;
  if (age < 0 || age > .146)
    return;
  releasedCatch.set(cam, h);
  const side = a.view === 'side', t = clamp((age + (side ? Math.max(0, h.start - h.lastCatch - .024) * .56 * Math.max(0, 1 - age / .036) : 0)) / .078), w = t * t * (3 - 2 * t);
  h.time = s.live;
  const v = clamp((age - .08) / .066), weight = 1 - v * v * (3 - 2 * v);
  const pose: Pose = { ...a, front: [...a.front], rear: [...a.rear], transfer: true, outletArms: true };
  for (const sign of [-1, 1]) {
    const key = sign === 1 ? 'rear' : 'front', arm = pose[key], old = h[key];
    const tx = sign === 1 ? (side ? 26 : 27) : (side ? 6 : 3), ty = sign === 1 ? (side ? -34 : -37) : (side ? -40 : -43);
    const ex = sign === 1 ? (side ? 13 : 16) : (side ? -6 : -10), ey = sign === 1 ? -46 : -48;
    const aim = [ex, ey, tx, ty];
    for (const i of [0, 1, 2, 3] as const)
      arm[i] += weight * (old[i] + (aim[i] - old[i]) * w - arm[i]);
    if (sign === 1) {
      arm[0] -= (side ? 4 : 2) * (1 - w);
      if (!side) {
        arm[2] += 8 * (1 - w);
        arm[3] += 5 * (1 - w);
      }
    }
    const [sx, sy] = joint(pose, sign * 8.6, -22);
    const k = Math.max(1, Math.hypot(arm[2] - sx, arm[3] - sy) / 35);
    arm[2] = sx + (arm[2] - sx) / k;
    arm[3] = sy + (arm[3] - sy) / k;
    balanceJoint(arm, sx, sy, arm[2], arm[3], 18);
  }
  return { ...m, pose, wristMoved: true };
}
