import ContactSection from "./ContactSection.jsx";
import Questions from "./Questions.jsx";

export default function HomePage() {
  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#f6f7fb]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#043c6f] via-[#2B7A8F] to-[#5bc5a7] text-white">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="relative container mx-auto px-6 py-20 lg:py-32">
          <div className="max-w-5xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
              Исламская рассрочка <span className="whitespace-nowrap text-white">в Чечне</span>
            </h1>
            <p className="text-xl md:text-2xl text-white/90 mb-12 leading-relaxed max-w-3xl mx-auto">
              До заявки узнайте полную цену и платёж в месяц. После покупки следите за графиком и остатком с телефона по личной ссылке.
            </p>
            <div className="flex flex-col sm:flex-row gap-6 justify-center">
              <a
                href="/calculator/"
                className="inline-flex items-center justify-center px-8 py-4 bg-white text-[#043c6f] font-semibold rounded-full hover:bg-gray-100 transition-all duration-300 transform hover:scale-105 shadow-lg text-lg"
              >
                Рассчитать рассрочку
              </a>
              <a
                href="/check/"
                className="inline-flex items-center justify-center px-8 py-4 bg-white/10 text-white font-semibold rounded-full hover:bg-white/20 transition-all duration-300 border border-white/30 text-lg backdrop-blur-sm"
              >
                Мои рассрочки
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-[#223042] mb-4">
              Как устроена рассрочка Kataloff
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Жители Грозного и других населённых пунктов Чечни могут подать заявку онлайн. Вы выбираете товар, мы покупаем его и продаём вам в рассрочку с согласованной наценкой.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-2xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-[#223042] mb-4">Цена до покупки</h3>
              <p className="text-gray-600 leading-relaxed">
                В калькуляторе видно, сколько вы заплатите за товар с учётом наценки. Точную цену согласуем до подписания договора.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-2xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-[#223042] mb-4">Выбор условий</h3>
              <p className="text-gray-600 leading-relaxed">
                Меняйте срок и первый взнос, чтобы сравнить ежемесячный платёж и общую сумму покупки.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-2xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-[#223042] mb-4">Личный кабинет</h3>
              <p className="text-gray-600 leading-relaxed">
                Откройте личную ссылку от Kataloff. Вы увидите, сколько уже внесли, сколько осталось и когда следующий платёж.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-[#f6f7fb]">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-[#223042] mb-4">
              Как подать заявку с телефона
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Для начала узнайте цену товара в магазине.
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-2xl font-bold text-white">1</span>
                </div>
                <h3 className="text-xl font-semibold text-[#223042] mb-4">Сравните платежи</h3>
                <p className="text-gray-600">
                  Укажите цену товара и срок в калькуляторе. Выберите, есть ли у вас поручитель и первый взнос.
                </p>
              </div>

              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-2xl font-bold text-white">2</span>
                </div>
                <h3 className="text-xl font-semibold text-[#223042] mb-4">Укажите товар</h3>
                <p className="text-gray-600">
                  Нажмите «Оформить рассрочку». Введите ФИО и название товара.
                </p>
              </div>

              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-[#043c6f] to-[#5bc5a7] rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-2xl font-bold text-white">3</span>
                </div>
                <h3 className="text-xl font-semibold text-[#223042] mb-4">Отправьте заявку</h3>
                <p className="text-gray-600">
                  Проверьте сообщение в WhatsApp и отправьте его. Мы рассмотрим заявку и свяжемся с вами.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>



      <Questions />

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-[#043c6f] to-[#5bc5a7] text-white">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Сколько платить в месяц?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            Рассчитайте платёж и полную цену покупки без ввода личных данных.
          </p>
          <a
            href="/calculator/"
            className="inline-flex items-center justify-center px-8 py-4 bg-white text-[#043c6f] font-semibold rounded-full hover:bg-gray-100 transition-all duration-300 transform hover:scale-105 shadow-lg text-lg"
          >
            Рассчитать рассрочку
          </a>
        </div>
      </section>

      <ContactSection />
    </div>
  );
}
