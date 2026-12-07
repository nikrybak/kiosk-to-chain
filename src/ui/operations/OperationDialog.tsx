"use client";

import type { OperationDto } from "~/modules/api";
import { money, signedMoney, signTone, units } from "~/ui/format";
import { Button, Dialog } from "~/ui/kit";
import { panel } from "~/ui/panel";

type OperationDialogProps = {
  readonly operation: OperationDto | null;
  readonly shopName: (id: number) => string;
  readonly onClose: () => void;
};

export function OperationDialog({ operation, shopName, onClose }: OperationDialogProps) {
  return (
    <Dialog
      open={operation !== null}
      title={operation === null ? "" : `Операция №${String(operation.id)}: ${operation.typeLabel}`}
      onClose={onClose}
      actions={<Button onClick={onClose}>Закрыть</Button>}
    >
      {operation === null ? null : (
        <>
          <dl className={panel.facts}>
            <div>
              <dt>День</dt>
              <dd>{operation.day}</dd>
            </div>
            <div>
              <dt>Точка</dt>
              <dd>{shopName(operation.shopId)}</dd>
            </div>
            <div>
              <dt>Источник</dt>
              <dd>
                {operation.sourceLabel}
                {operation.ruleId === null ? "" : `, правило №${String(operation.ruleId)}`}
              </dd>
            </div>
            <div>
              <dt>Сумма</dt>
              <dd className={panel[signTone(operation.amount)]}>{signedMoney(operation.amount)}</dd>
            </div>
            <div>
              <dt>Деньги было</dt>
              <dd>{money(operation.cashBefore)}</dd>
            </div>
            <div>
              <dt>Деньги стало</dt>
              <dd>{money(operation.cashAfter)}</dd>
            </div>
          </dl>
          {operation.lines.length > 0 ? (
            <div className={panel.scroll}>
              <table className={panel.lines}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Кол-во</th>
                    <th>Цена</th>
                    <th>Себестоимость</th>
                    <th>Остаток было</th>
                    <th>Остаток стало</th>
                  </tr>
                </thead>
                <tbody>
                  {operation.lines.map((line) => (
                    <tr key={line.productId}>
                      <td>{line.name}</td>
                      <td>{units(line.qty)}</td>
                      <td>{money(line.unitPrice)}</td>
                      <td>{money(line.unitCost)}</td>
                      <td>{line.stockBefore}</td>
                      <td>{line.stockAfter}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={panel.muted}>Операция без товаров: двигаются только деньги</p>
          )}
        </>
      )}
    </Dialog>
  );
}
