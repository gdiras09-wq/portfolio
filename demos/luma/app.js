'use strict';
const dialog = document.querySelector('#booking');
const content = dialog.querySelector('#content');
const title = dialog.querySelector('#title');
const cards = [...document.querySelectorAll('.service')];
const services = cards.map(card => card.querySelector('strong').textContent);
const slots = ['9:00 AM', '10:30 AM', '11:30 AM', '1:00 PM', '2:30 PM', '4:00 PM'];
let visit;

// Offset before extracting the date so travelers see the same Philippine calendar.
function dateKey(days) {
  return new Date(Date.now() + (8 + 24 * days) * 3600000).toISOString().slice(0, 10);
}

function render(step, heading, html) {
  dialog.querySelector('#step').textContent = step ? 'Step ' + step + ' of 3' : 'Demo complete';
  title.textContent = heading;
  content.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  title.focus();
  dialog.scrollTop = 0;
}

function chooseService() {
  render(1, 'Choose a service', `<div class="options">${services.map(service =>
    `<button class="option">${service}</button>`).join('')}</div>`);
  content.querySelectorAll('.option').forEach((button, i) => {
    button.onclick = () => {
      visit.service = services[i];
      schedule();
    };
  });
}

function schedule(message = '') {
  render(2, visit.service, `
    <label for="date">Visit date · next 60 days</label>
    <input type="date" id="date" required min="${dateKey(1)}" max="${dateKey(60)}" aria-describedby="error">
    <fieldset><legend>Sample times · Philippines</legend>
      <div class="slots">${slots.map(time =>
        `<button class="slot" aria-pressed="${time === visit.time}">${time}</button>`).join('')}</div>
    </fieldset>
    <p id="error" class="error" role="alert"></p>
    <div class="actions">
      <button class="secondary" id="back">Back</button>
      <button class="primary" id="review">Review visit →</button>
    </div>`);
  const date = content.querySelector('#date');
  const error = content.querySelector('#error');
  date.value = visit.date;
  error.textContent = message;
  date.oninput = () => {
    visit.date = date.value;
    error.textContent = '';
  };
  const buttons = content.querySelectorAll('.slot');
  buttons.forEach((button, i) => {
    button.onclick = () => {
      visit.time = slots[i];
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button));
      error.textContent = '';
    };
  });
  content.querySelector('#back').onclick = chooseService;
  content.querySelector('#review').onclick = () => {
    visit.date = date.value;
    if (!date.validity.valid || visit.date < dateKey(1) || visit.date > dateKey(60)) {
      error.textContent = 'Choose a date from tomorrow through the next 60 days.';
      date.focus();
    } else if (!visit.time) {
      error.textContent = 'Choose a time for your visit.';
      buttons[0].focus();
    } else {
      review();
    }
  };
}

function review(complete = false) {
  const day = new Date(visit.date + 'T12:00:00+08:00').toLocaleDateString('en-PH',
    {dateStyle: 'full', timeZone: 'Asia/Manila'});
  render(complete ? 0 : 3, complete ? 'Sample visit confirmed' : 'Review your visit', `
    <dl class="summary">
      <div><dt>Service</dt><dd>${visit.service}</dd></div>
      <div><dt>Date</dt><dd>${day}</dd></div>
      <div><dt>Time</dt><dd>${visit.time} PHT</dd></div>
    </dl>
    <div class="actions">${complete
      ? '<button class="primary" id="reset">Start again</button>'
      : '<button class="secondary" id="back">Edit</button><button class="primary" id="confirm">Confirm demo</button>'}
    </div>`);
  if (complete) {
    content.querySelector('#reset').onclick = () => begin();
    return;
  }
  content.querySelector('#back').onclick = () => schedule();
  content.querySelector('#confirm').onclick = () => {
    if (visit.date < dateKey(1)) return schedule('That date has passed. Choose another day.');
    review(true);
  };
}

function begin(service = '') {
  visit = {service, date: '', time: ''};
  if (service) schedule();
  else chooseService();
}

document.querySelectorAll('[data-book]').forEach(button => button.onclick = () => begin());
cards.forEach((card, i) => card.onclick = () => begin(services[i]));
dialog.querySelector('.close').onclick = () => dialog.close();
