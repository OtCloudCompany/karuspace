import {
  Component,
  OnInit,
  Optional,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

/**
 * Self-archiving instructions. Opened as a dialog from the "Deposit your research" button on the
 * home page (there is no /self-archive route, which is why that link used to give a 404).
 */
@Component({
  selector: 'ds-self-archive',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './self-archive.component.html',
  styleUrl: './self-archive.component.scss',
})
export class SelfArchiveComponent implements OnInit {
  constructor(
    private titleService: Title,
    @Optional() public activeModal: NgbActiveModal,
  ) { }

  ngOnInit(): void {
    if (!this.activeModal) {
      this.titleService.setTitle('KarUSpace - Self-Archiving Instructions');
    }
  }

  close(): void {
    this.activeModal?.close();
  }
}
