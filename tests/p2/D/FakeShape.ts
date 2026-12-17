import { Shape } from '../../../src/domain/Shape.js';

export class FakeShape extends Shape {
  readonly #type: string;

  public constructor(id: string, type = 'fake') {
    super(id);
    this.#type = type;
  }

  public override get type(): string { return this.#type; }
  public override clone(): FakeShape { return new FakeShape(this.id, this.#type); }
  protected override planMove(_dx: number, _dy: number): () => void { return () => {}; }
  protected override planScale(_factor: number): () => void { return () => {}; }
}
