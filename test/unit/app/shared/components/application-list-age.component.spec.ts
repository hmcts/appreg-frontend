import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ApplicationListAgeComponent } from '@components/application-list-age/application-list-age.component';
import { ApplicationListStatus } from '@openapi';

describe('ApplicationListAgeComponent', () => {
  let fixture: ComponentFixture<ApplicationListAgeComponent>;

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-21T12:00:00Z'));
    await TestBed.configureTestingModule({
      imports: [ApplicationListAgeComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(ApplicationListAgeComponent);
    fixture.componentRef.setInput('date', '2026-11-21');
    fixture.componentRef.setInput('status', ApplicationListStatus.OPEN);
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the age without hover or focus, alongside the date and highlight', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.contextual-date--red')).not.toBeNull();
    expect(
      element.querySelector('.contextual-date__date')?.textContent,
    ).toContain('2026');
    expect(element.querySelector('.contextual-date__age')?.textContent).toBe(
      '30 days ago',
    );
    expect(
      element.querySelector('[title], [role="tooltip"], [tabindex]'),
    ).toBeNull();
  });

  it('shows the age and its basis as a read-only summary list in the details view', () => {
    fixture.componentRef.setInput('details', true);
    fixture.detectChanges();
    const summary: HTMLElement | null = fixture.nativeElement.querySelector(
      'dl.govuk-summary-list',
    );
    expect(summary?.querySelector('dt')?.textContent?.trim()).toBe('List age');
    expect(summary?.querySelector('dd')?.textContent?.trim()).toBe(
      '30 days since list date',
    );
    expect(summary?.querySelector('a, button')).toBeNull();
  });

  it('preserves the date without an indicator for closed lists and hides their details age', () => {
    fixture.componentRef.setInput('status', ApplicationListStatus.CLOSED);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.contextual-date')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('2026');
    fixture.componentRef.setInput('details', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  it('shows future lists as scheduled without an ageing colour', () => {
    fixture.componentRef.setInput('date', '2026-12-22');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Scheduled');
    expect(
      fixture.nativeElement.querySelector('[class*="contextual-date--"]'),
    ).toBeNull();
  });
});
