import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-reference-data',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  styleUrl: './reference-data.component.scss',
  templateUrl: './reference-data.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReferenceDataComponent {}
