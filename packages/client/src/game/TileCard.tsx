import {
  BOARD,
  ECONOMY,
  STATION_RENT,
  UTILITY_MULT,
  LANDMARKS,
  mortgageValue,
  roundMoney,
  unmortgageCost,
  type Action,
  type PlayerId,
  type PlayerView,
} from '@vinapoly/engine';
import { GROUP_COLORS, GROUP_NAMES, landmarksOn, money, playerColor, tileName } from './format';
import { TileArt } from './TileArt';

/** Details of one tile, with the build / sell / mortgage buttons that are legal right now. */
export function TileCard({
  tile,
  view,
  legal,
  act,
  name,
  onClose,
}: {
  tile: number;
  view: PlayerView;
  legal: Action[];
  act: (a: Action) => void;
  name: (id: PlayerId | null) => string;
  onClose: () => void;
}) {
  const t = BOARD[tile];
  const mult = view.init.options.rentMult ?? 1;
  const rent = (n: number) => money(roundMoney(n * mult));
  const ps = view.props[tile];
  const can = (k: Action['t']) => legal.find((a) => a.t === k && 'tile' in a && a.tile === tile);
  const buttons: Array<[Action | undefined, string]> = [
    [can('build'), ps?.houses === 4 ? 'Nâng lên khách sạn' : 'Xây nhà'],
    [can('sell'), ps?.houses === 5 ? 'Bán khách sạn' : 'Bán 1 nhà'],
    [can('mortgage'), `Thế chấp (+${'price' in t ? money(mortgageValue(tile)) : ''})`],
    [can('unmortgage'), `Chuộc (−${'price' in t ? money(ps?.liftAtPar ? mortgageValue(tile) : unmortgageCost(tile)) : ''})`],
    [can('pickTile'), 'Chọn ô này'],
    [can('sellLand'), ps?.mortgaged ? 'Đem ra đấu giá (đang thế chấp)' : 'Đem ra đấu giá để trả nợ'],
  ];
  const available = buttons.filter(([a]) => a);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal tile-card" onClick={(e) => e.stopPropagation()}>
        <div className="tc-head" style={{ background: t.kind === 'land' ? GROUP_COLORS[t.group] : '#3b2a22' }}>
          <TileArt tile={tile} where="card" />
          <div className="tc-title">{tileName(tile)}</div>
          {landmarksOn() && LANDMARKS[tile] && <div className="tc-sub">{LANDMARKS[tile].sight}</div>}
          {t.kind === 'land' && <div className="tc-sub">Nhóm {GROUP_NAMES[t.group]}</div>}
        </div>
        <div className="tc-body">
          {t.kind === 'land' && (
            <table className="rent-table">
              <tbody>
                {['Đất trống', '1 nhà', '2 nhà', '3 nhà', '4 nhà', 'Khách sạn'].map((label, k) => (
                  <tr key={k} className={ps?.houses === k ? 'on' : ''}>
                    <td>{label}</td>
                    <td>{rent(t.rent[k])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {t.kind === 'land' && <p className="muted">Trọn nhóm, đất trống: thuê x2. Giá nhà {money(t.houseCost)}.</p>}
          {t.kind === 'station' && (
            <p>Thuê theo số bến cùng chủ: {STATION_RENT.slice(1).map(rent).join(' · ')}</p>
          )}
          {t.kind === 'utility' && <p>Thuê = {UTILITY_MULT[1] * mult} × tổng xúc xắc (có 1 công ty), {UTILITY_MULT[2] * mult} × tổng (có cả 2), làm tròn lên 10K.</p>}
          {t.kind === 'tax' && <p>Nộp {money(t.amount)} cho ngân hàng.</p>}
          {(t.kind === 'chance' || t.kind === 'chest') && <p>Rút một thẻ {t.name} và làm theo.</p>}
          {t.kind === 'corner' && (
            <p>
              {
                {
                  go: `Đi qua hoặc dừng ở đây nhận ${money(ECONOMY.salary)}.`,
                  jail: 'Dừng ở đây bằng xúc xắc thì chỉ là thăm tù.',
                  freeParking: view.init.options.festival
                    ? 'Lễ hội: chọn 1 ô của bạn, tiền thuê x2 cho tới lễ hội kế.'
                    : view.init.options.freeParkingPot
                      ? `Hũ tiền hiện có ${money(view.pot)}.`
                      : 'Nghỉ chân, không có gì xảy ra.',
                  goToJail: 'Đi thẳng vào tù, không qua Bắt đầu.',
                }[t.corner]
              }
            </p>
          )}
          {'price' in t && (
            <p>
              Giá {money(t.price)} · Thế chấp {money(mortgageValue(tile))}
              <br />
              Chủ:{' '}
              {ps?.owner ? (
                <b style={{ color: playerColor(ps.owner) }}>{name(ps.owner)}</b>
              ) : (
                'Ngân hàng'
              )}
              {ps?.mortgaged && <b className="warn"> · đang thế chấp</b>}
            </p>
          )}
          {available.length === 0 && (
            <p className="tile-hint muted small">
              {t.kind === 'land' && ps?.owner === null
                ? 'Đất chưa có chủ: dừng đúng ô này mới mua được.'
                : t.kind === 'land' && ps?.owner
                  ? `Đất của ${name(ps.owner)}: chỉ chủ đất hoặc người đang mắc nợ mới thao tác được ở đây lúc này.`
                  : 'Chưa có thao tác nào với ô này lúc này.'}
            </p>
          )}
          <div className="btn-row">
            {available
              .map(([a, label]) => (
                <button key={label} className="btn" onClick={() => act(a!)}>
                  {label}
                </button>
              ))}
            <button className="btn ghost" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
