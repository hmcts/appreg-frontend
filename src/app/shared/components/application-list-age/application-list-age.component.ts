import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DateTimePipe } from '@core/pipes/dateTime.pipe';
import { ApplicationListStatus } from '@openapi';
import {
  ApplicationListAge,
  applicationListAge,
} from '@util/application-list-age';

@Component({
  selector: 'app-application-list-age',
  standalone: true,
  imports: [DateTimePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './application-list-age.component.html',
  styleUrl: './application-list-age.component.scss',
})
export class ApplicationListAgeComponent {
  readonly date = input<string>();
  readonly status = input<ApplicationListStatus>();
  readonly details = input(false);
  readonly highlight = input(true);

  get age(): ApplicationListAge | null {
    return applicationListAge(this.date(), this.status());
  }
}
